# CUTM Academic Hub

A cloud-backed academic resource-sharing platform for CUTM students. The application helps students discover approved learning materials, contribute PDF resources, and access shared resources through a moderated workflow.

> **Project status:** Working prototype. The frontend is implemented with HTML, CSS and JavaScript and integrates with AWS services. Public frontend deployment and production hardening are not yet completed. The sample catalogue currently present in the frontend should be treated as illustrative data, not official university material.

## Table of contents

- [Features](#features)
- [User roles](#user-roles)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Resource submission workflow](#resource-submission-workflow)
- [Repository structure](#repository-structure)
- [Run locally](#run-locally)
- [AWS configuration](#aws-configuration)
- [API routes used by the frontend](#api-routes-used-by-the-frontend)
- [Security notes](#security-notes)
- [Screenshots](#screenshots)
- [Current limitations and next steps](#current-limitations-and-next-steps)
- [Contributors](#contributors)

## Features

- Student registration, email verification, sign-in and sign-out using Amazon Cognito.
- Browse approved academic resources.
- Search and filter resources by title, subject, resource type, branch and semester.
- Submit PDF learning materials for administrator review.
- Store uploaded PDF files in a private Amazon S3 bucket.
- Store resource metadata and moderation status in Amazon DynamoDB.
- Administrator review queue with approve/reject actions.
- Download approved PDF resources using time-limited presigned URLs.
- Save resources in the browser for quick access.

## User roles

### Student
- Register and verify an email address.
- Sign in and sign out.
- Explore approved resources.
- Submit PDF learning materials.
- Download approved PDF files.
- Save useful resources.

### Administrator
- Has access to student workflows as well.
- View pending submissions.
- Approve or reject submitted resources.
- Perform moderation actions protected by backend authorization.

Administrator access must be enforced by the backend using the Cognito group claim. Hiding an admin navigation item in the browser is not a security control.

## Technology stack

| Layer | Technology | Responsibility |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | Browser interface and user interactions |
| Identity | Amazon Cognito User Pool | Registration, email verification, sign-in and group membership |
| API | Amazon API Gateway (HTTP API) | HTTPS endpoints and JWT-protected API access |
| Compute | AWS Lambda (Python) | Resource logic, moderation and presigned URL generation |
| File storage | Amazon S3 | Private PDF object storage |
| Database | Amazon DynamoDB | Resource metadata and moderation status |
| Region | `ap-south-1` | AWS Asia Pacific (Mumbai) deployment region |

## System architecture

The browser application authenticates users with Cognito and calls the backend through API Gateway. API Gateway routes requests to Lambda. Lambda reads and writes resource metadata in DynamoDB and generates temporary presigned URLs for private S3 objects.

![CUTM Academic Hub AWS system architecture](docs/diagrams/system-architecture.svg)

**Data separation:** PDF file contents are stored in S3. Searchable resource details (such as title, subject, branch, semester, file key and moderation status) are stored in DynamoDB. The project presentation identifies the DynamoDB table as `CUTMResources`.

## Resource submission workflow

1. A user registers and verifies their email through Cognito.
2. The user signs in and receives an authenticated session.
3. The browser requests an upload URL from the backend.
4. The browser uploads the PDF directly to the private S3 bucket using the presigned URL.
5. The browser submits resource metadata to the backend.
6. Lambda stores the metadata with `PENDING` moderation status in DynamoDB.
7. An authorised administrator reviews the pending submission.
8. The administrator approves or rejects it. Only `APPROVED` resources appear in the student library.
9. For an approved resource, the backend generates a time-limited download URL.

![CUTM Academic Hub resource workflow](docs/diagrams/resource-workflow.svg)

## Repository structure

The project is a lightweight static frontend with a Python Lambda backend package. The structure below describes the intended clean repository layout; retain any additional files your current implementation requires.

```text
cutm-academic-hub/
├── assets/
│   ├── favicon.svg
│   └── logo.svg
├── lambda-package/
│   └── lambda_function.py
├── docs/
│   ├── diagrams/
│   │   ├── system-architecture.svg
│   │   └── resource-workflow.svg
│   └── screenshots/
├── app.js
├── auth.js
├── auth-ui.js
├── index.html
├── styles.css
├── .gitignore
└── README.md
```

Do not commit backup copies (`*.backup`, `*.bak`), deployment ZIPs, local credentials, private keys, access-key files, or generated AWS configuration containing secrets.

## Run locally

This is a static browser frontend using ES modules and remote AWS services. Open it through a local HTTP server rather than using a `file://` URL.

### Option A — VS Code Live Server

1. Open the project folder in Visual Studio Code.
2. Install the **Live Server** extension if it is not already installed.
3. Right-click `index.html`.
4. Select **Open with Live Server**.
5. Confirm that the local URL matches the origin allowed by your API and S3 CORS configuration.

### Option B — Python

From the project root:

```powershell
python -m http.server 5500
```

Then open:

```text
http://localhost:5500
```

If the configured AWS CORS policy only permits `http://127.0.0.1:5500`, use that exact host instead. `localhost` and `127.0.0.1` are different origins for browser CORS.

## AWS configuration

The project uses AWS region `ap-south-1`. Configure the following resources in the AWS account used for this project.

### 1. Amazon Cognito

- Use the existing Cognito User Pool and app client configured for the frontend.
- Enable email-based sign-in and the email verification flow.
- Create an administrator group named `Admin` if the Lambda authorizer/role-check logic expects that exact group name.
- Add administrator accounts to that group only after verifying their identity.
- Keep the User Pool ID and app client ID in the frontend configuration; these identifiers are not passwords, but do not publish credentials or secret keys.

The current frontend authentication module uses AWS Amplify Auth v6 and imports from `https://esm.sh/aws-amplify@6`.

### 2. Amazon S3

- Use a dedicated bucket for uploaded academic PDFs.
- Keep **Block Public Access** enabled.
- Enable server-side encryption.
- Configure bucket CORS to allow the exact development or deployed frontend origin and the required `PUT`/`GET` methods and headers.
- Allow the Lambda execution role to create presigned upload/download URLs and access only the required bucket objects.
- Do not make the bucket public to simplify downloads.

### 3. Amazon DynamoDB

- Create/use the resource metadata table expected by `lambda-package/lambda_function.py`.
- The project presentation refers to the table as `CUTMResources`; verify the exact table name and partition/sort key attributes in the Lambda source before creating or changing a table.
- Store resource metadata, S3 object key and moderation state (`PENDING`, `APPROVED` or `REJECTED`).

### 4. AWS Lambda

- Package the Python handler and its dependencies, if any.
- Set the Lambda handler to the actual handler function in `lambda-package/lambda_function.py`.
- Configure environment variables for the S3 bucket, DynamoDB table and any other values referenced by the handler.
- Attach a least-privilege execution role for the required S3 and DynamoDB actions.
- The backend must validate the Cognito identity and enforce administrator-only moderation actions.

### 5. Amazon API Gateway

- Create/configure the HTTP API routes expected by the frontend and integrate them with the Lambda function.
- Configure a JWT authorizer using the Cognito User Pool issuer and app client audience.
- Attach the authorizer to protected routes.
- Configure CORS for the exact frontend origin, required methods and headers (`Authorization`, `Content-Type`).
- Deploy the API to a stage and update `API_BASE_URL` in `app.js` if the invoke URL changes.

### 6. Frontend configuration

Check these configuration points before running:

- `auth.js`: Cognito User Pool ID, app client ID and AWS region.
- `app.js`: `API_BASE_URL`.
- S3 bucket CORS: frontend origin.
- API Gateway CORS: frontend origin and request headers.

**Important:** Never put AWS access key IDs, secret access keys, session tokens, private keys or IAM user credentials in frontend JavaScript, GitHub, screenshots or README files. The browser should use Cognito tokens; AWS service permissions belong to the Lambda execution role.

## API routes used by the frontend

The current frontend code calls the following routes. Confirm that the deployed API Gateway routes match these paths and HTTP methods.

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/resources` | Retrieve approved resources |
| `POST` | `/resources/upload-url` | Request a presigned S3 upload URL |
| `POST` | `/resources` | Save resource metadata after upload |
| `GET` | `/admin/resources` | Retrieve pending submissions for administrators |

The frontend also performs administrator moderation and PDF download operations. **Verify the exact method and path for those operations in `app.js` and `lambda-package/lambda_function.py` before documenting or changing API Gateway routes.** Do not guess route names.

## Security notes

- Keep the S3 bucket private and use short-lived presigned URLs.
- Require Cognito authentication for protected API routes.
- Enforce administrator permissions inside Lambda, not only in frontend navigation.
- Use least-privilege IAM policies for Lambda and developer identities.
- Do not commit `resource-key.json`, AWS credential files, `.env` files, access keys or secret values.
- Rotate/revoke any credential that has accidentally been committed or exposed. Removing it in a later commit does not remove it from Git history.
- Avoid publishing account IDs, user identifiers, private API details or personally identifying information in screenshots.

## Screenshots

Add genuine screenshots captured from the running application to `docs/screenshots/`. Suggested filenames:

| Filename | What to capture |
|---|---|
| `dashboard.png` | Overview page after sign-in |
| `explore-resources.png` | Resource library and filters |
| `contribute-resource.png` | PDF contribution form |
| `admin-review.png` | Administrator pending-submissions view |
| `resource-details.png` | Resource details/download view |

Use screenshots of the actual current build. Do not use mockups or sample data screenshots in a way that implies the content is official or production data. Redact email addresses, user IDs, account IDs and other private details before committing.

After adding the images, the README can display them with:

```markdown
![Dashboard](docs/screenshots/dashboard.png)
![Explore resources](docs/screenshots/explore-resources.png)
```

## Current limitations and next steps

- The frontend currently contains an illustrative sample catalogue in `app.js`; label it clearly or remove it when the live resource API is the intended source of truth.
- The project has not yet been publicly deployed as a frontend website.
- Verify the full API route list against the current Lambda source and API Gateway configuration.
- Add real application screenshots after removing demo/sample UI labels and test data.
- Add automated tests, input validation, logging and monitoring before production use.
- Conduct broader testing with student and administrator accounts.

## Contributors

Add the final approved team member names and registration numbers here. Confirm spelling and numbers with the team before publishing this section.

---

**Academic project:** CUTM Academic Hub  
**AWS Region:** Asia Pacific (Mumbai) — `ap-south-1`  
**Repository:** `PrakashMoharana104/cutm-academic-hub`
