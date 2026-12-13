# CUTM Academic Hub — Phase 1

A polished, responsive frontend with a local demo data layer.

## Run locally
1. Extract the ZIP.
2. Open the folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.

## Included
- Responsive dashboard and resource library
- Search and filters (type, branch, semester)
- Saved resources using localStorage
- Resource detail modal
- Contribution form with PDF type/size checks (5 MB demo limit)
- Local demo moderation queue
- Dark mode
- Inline SVG brand mark and favicon

## Important limitations
This is **not yet a production website**. Data and submissions are stored in the current browser only. There is no real authentication, shared database, cloud file storage, or secure admin authorization. The sample catalogue entries are illustrative and do not include actual academic PDFs.

## Planned AWS phase
- Amazon Cognito: student/admin authentication
- API Gateway + AWS Lambda: backend API and server-side authorization
- Amazon DynamoDB: resource metadata and moderation state
- Amazon S3: PDF storage with private access and short-lived presigned URLs
- AWS Amplify Hosting: frontend hosting
- CloudWatch and AWS Budgets: operational visibility and cost alerts

Never put AWS secret access keys in browser JavaScript. The admin role must be checked by the backend, not by hiding a button in the frontend. Only upload content you are authorized to share.
