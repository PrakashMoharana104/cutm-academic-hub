import json
import boto3
import uuid

from datetime import datetime, timezone
from boto3.dynamodb.conditions import Attr
from botocore.exceptions import ClientError

s3 = boto3.client("s3")
dynamodb = boto3.resource("dynamodb")

BUCKET_NAME = "cutm-academic-hub-files-246064376512"
TABLE_NAME = "CUTMResources"

table = dynamodb.Table(TABLE_NAME)


# ==========================================
# STANDARD API RESPONSE
# ==========================================

def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": {
            "Content-Type": "application/json"
        },
        "body": json.dumps(body)
    }


# ==========================================
# ADMIN AUTHORIZATION
# ==========================================

def is_admin(claims):

    groups = claims.get("cognito:groups", [])

    print("DEBUG - Cognito groups received:", repr(groups))
    print("DEBUG - Available JWT claims:", list(claims.keys()))

    if isinstance(groups, str):

        try:
            groups = json.loads(groups)

        except (json.JSONDecodeError, TypeError):

            groups = [
                group.strip().strip("'\"")
                for group in groups.strip("[]").split(",")
                if group.strip()
            ]

    if not isinstance(groups, list):
        groups = []

    print("DEBUG - Parsed Cognito groups:", repr(groups))

    return "Admins" in groups


# ==========================================
# GET RESOURCES BY STATUS
# ==========================================

def get_all_resources(status):

    result = table.scan(
        FilterExpression=Attr("status").eq(status)
    )

    items = result.get("Items", [])

    while "LastEvaluatedKey" in result:

        result = table.scan(
            FilterExpression=Attr("status").eq(status),
            ExclusiveStartKey=result["LastEvaluatedKey"]
        )

        items.extend(result.get("Items", []))

    return items


# ==========================================
# MAIN LAMBDA HANDLER
# ==========================================

def lambda_handler(event, context):

    try:

        route = event.get("routeKey", "")

        body = event.get("body")

        if isinstance(body, str):
            body = json.loads(body)

        elif not isinstance(body, dict):
            body = {}

        claims = (
            event.get("requestContext", {})
            .get("authorizer", {})
            .get("jwt", {})
            .get("claims", {})
        )

        user_id = claims.get("sub")

        if not user_id:

            return response(401, {
                "error": "Authentication required"
            })

        # =====================================
        # GET APPROVED RESOURCES
        # =====================================

        if route == "GET /resources":

            items = get_all_resources("APPROVED")

            return response(200, {
                "resources": items,
                "count": len(items)
            })

        # =====================================
        # GENERATE UPLOAD URL
        # =====================================

        elif route == "POST /resources/upload-url":

            filename = body.get("filename", "")
            content_type = body.get("contentType", "")

            if not filename.lower().endswith(".pdf"):

                return response(400, {
                    "error": "Only PDF files are allowed"
                })

            if content_type != "application/pdf":

                return response(400, {
                    "error": "Invalid content type"
                })

            file_id = str(uuid.uuid4())

            object_key = f"resources/{file_id}.pdf"

            upload_url = s3.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": BUCKET_NAME,
                    "Key": object_key,
                    "ContentType": "application/pdf"
                },
                ExpiresIn=300
            )

            return response(200, {
                "uploadUrl": upload_url,
                "fileKey": object_key,
                "expiresIn": 300
            })

        # =====================================
        # SAVE RESOURCE METADATA
        # =====================================

        elif route == "POST /resources":

            required_fields = [
                "title",
                "type",
                "branch",
                "semester",
                "subject",
                "year",
                "fileKey",
                "fileName"
            ]

            for field in required_fields:

                if not body.get(field):

                    return response(400, {
                        "error": f"Missing field: {field}"
                    })

            file_key = body["fileKey"]

            if (
                not file_key.startswith("resources/")
                or not file_key.endswith(".pdf")
            ):

                return response(400, {
                    "error": "Invalid file key"
                })

            try:

                file_info = s3.head_object(
                    Bucket=BUCKET_NAME,
                    Key=file_key
                )

            except Exception:

                return response(400, {
                    "error": "Uploaded PDF not found in S3"
                })

            if (
                file_info["ContentLength"] > 5 * 1024 * 1024
                or file_info["ContentType"] != "application/pdf"
            ):

                return response(400, {
                    "error": "Invalid PDF file"
                })

            resource_id = str(uuid.uuid4())

            item = {
                "resourceId": resource_id,
                "title": body["title"],
                "type": body["type"],
                "branch": body["branch"],
                "semester": str(body["semester"]),
                "subject": body["subject"],
                "year": str(body["year"]),
                "description": body.get(
                    "description",
                    "Student-submitted resource."
                ),
                "fileName": body["fileName"],
                "fileKey": file_key,
                "uploadedBy": user_id,
                "status": "PENDING",
                "createdAt": datetime.now(
                    timezone.utc
                ).isoformat()
            }

            table.put_item(Item=item)

            return response(201, {
                "message": "Resource saved successfully",
                "resourceId": resource_id,
                "status": "PENDING"
            })

        # =====================================
        # GENERATE DOWNLOAD URL
        # =====================================

        elif route == "GET /resources/download":

            params = event.get("queryStringParameters") or {}

            resource_id = params.get("resourceId")

            if not resource_id:

                return response(400, {
                    "error": "resourceId is required"
                })

            result = table.get_item(
                Key={"resourceId": resource_id}
            )

            item = result.get("Item")

            if not item or item.get("status") != "APPROVED":

                return response(404, {
                    "error": "Approved resource not found"
                })

            download_url = s3.generate_presigned_url(
                "get_object",
                Params={
                    "Bucket": BUCKET_NAME,
                    "Key": item["fileKey"],
                    "ResponseContentDisposition":
                        f'attachment; filename="{item["fileName"]}"'
                },
                ExpiresIn=300
            )

            return response(200, {
                "downloadUrl": download_url,
                "fileName": item["fileName"],
                "expiresIn": 300
            })

        # =====================================
        # ADMIN: GET PENDING RESOURCES
        # =====================================

        elif route == "GET /admin/resources":

            if not is_admin(claims):

                return response(403, {
                    "error": "Administrator access required"
                })

            items = get_all_resources("PENDING")

            return response(200, {
                "resources": items,
                "count": len(items)
            })

        # =====================================
        # ADMIN: APPROVE RESOURCE
        # =====================================

        elif route == "POST /admin/resources/approve":

            if not is_admin(claims):

                return response(403, {
                    "error": "Administrator access required"
                })

            resource_id = body.get("resourceId")

            if not resource_id:

                return response(400, {
                    "error": "resourceId is required"
                })

            try:

                table.update_item(
                    Key={
                        "resourceId": resource_id
                    },
                    UpdateExpression=(
                        "SET #status = :approved, "
                        "moderatedAt = :time, "
                        "moderatedBy = :admin"
                    ),
                    ConditionExpression=Attr(
                        "status"
                    ).eq("PENDING"),
                    ExpressionAttributeNames={
                        "#status": "status"
                    },
                    ExpressionAttributeValues={
                        ":approved": "APPROVED",
                        ":time": datetime.now(
                            timezone.utc
                        ).isoformat(),
                        ":admin": user_id
                    }
                )

                return response(200, {
                    "message": "Resource approved successfully",
                    "resourceId": resource_id,
                    "status": "APPROVED"
                })

            except ClientError as e:

                if (
                    e.response["Error"]["Code"]
                    == "ConditionalCheckFailedException"
                ):

                    return response(409, {
                        "error": "Resource not found or not pending"
                    })

                raise

        # =====================================
        # ADMIN: REJECT RESOURCE
        # =====================================

        elif route == "POST /admin/resources/reject":

            if not is_admin(claims):

                return response(403, {
                    "error": "Administrator access required"
                })

            resource_id = body.get("resourceId")

            if not resource_id:

                return response(400, {
                    "error": "resourceId is required"
                })

            try:

                table.update_item(
                    Key={
                        "resourceId": resource_id
                    },
                    UpdateExpression=(
                        "SET #status = :rejected, "
                        "moderatedAt = :time, "
                        "moderatedBy = :admin"
                    ),
                    ConditionExpression=Attr(
                        "status"
                    ).eq("PENDING"),
                    ExpressionAttributeNames={
                        "#status": "status"
                    },
                    ExpressionAttributeValues={
                        ":rejected": "REJECTED",
                        ":time": datetime.now(
                            timezone.utc
                        ).isoformat(),
                        ":admin": user_id
                    }
                )

                return response(200, {
                    "message": "Resource rejected successfully",
                    "resourceId": resource_id,
                    "status": "REJECTED"
                })

            except ClientError as e:

                if (
                    e.response["Error"]["Code"]
                    == "ConditionalCheckFailedException"
                ):

                    return response(409, {
                        "error": "Resource not found or not pending"
                    })

                raise

        # =====================================
        # UNKNOWN ROUTE
        # =====================================

        else:

            return response(404, {
                "error": "Route not found"
            })

    except Exception as e:

        print("Lambda error:", str(e))

        return response(500, {
            "error": "Internal server error"
        })