# REST API

Open [Swagger UI](http://localhost:8080/swagger-ui/index.html) or [OpenAPI JSON](http://localhost:8080/v3/api-docs) in local development. The temporary workspace preview uses 8082 in place of 8080. The frontend defaults to same-origin /api. Most endpoints require Authorization with the Bearer access token returned at login. Send JSON except where multipart is specified. All paths below are relative to /api.

| Area | Requests |
| --- | --- |
| Authentication | POST /auth/register, /auth/login, /auth/logout, /auth/refresh, /auth/forgot, /auth/reset, /auth/request-verification, /auth/verify, /auth/password |
| Profile | GET and PUT /me, POST /me/image, GET and POST /addresses, DELETE /addresses/{id} |
| Plants | POST and GET /plants, GET /plants/search?query=, GET, PUT and DELETE /plants/{id} |
| Care | POST /plants/{id}/care, GET /activity and /reminders |
| Plant Doctor | POST /diagnose and /diagnose-image, optionally prefixed with /plants/{id}. For photos, send multipart fields `file` and `crop`. Use an exact crop name from GET /doctor/status (`crops`). Unsupported, uncertain and mismatched results return 400 without saving a diagnosis. |
| Automatic photo check | POST /diagnose-plant or /plants/{id}/diagnose-plant with multipart `file`, optional `leaf`, and `consent` (false by default). Only true permits fallback to Plant.id. GET /doctor/status reports `plantId`, `speciesReady`, `healthReady`, and legacy `available`. |
| Media | POST /plants/{id}/image and /marketplace/products/{id}/image. Use multipart field file |
| Catalogue | GET /categories and /guides, POST /reports/{id} |
| Admin | GET /admin. POST /admin/users/{id}, /admin/products/{id}, /admin/reports/{id}. POST and DELETE categories and guides under /admin. PUT /admin/guides/{id} |

### Administrator permissions

Authenticated gardeners and farmers can POST /api/me/admin-applications with `{"reason":"I can review reported listings."}`. GET on the same path returns only the signed-in account’s requests. Only one pending application is allowed per account.

Administrators review GET /api/admin/applications and POST /api/admin/applications/{id}/review with `{"decision":"APPROVED","feedback":"Welcome to the team."}` or a decision of REJECTED. Feedback is optional. An approval grants admin access and revokes the applicant's sessions in the same transaction as the decision. Rejection leaves their existing role intact. Once a decision is recorded it cannot be changed or replayed.

PUT /api/admin/users/{id}/role is now restricted to demotion. Direct promotion is rejected. To demote a promoted administrator, pass the exact previousRole returned by GET /api/admin, for example `{"role":"FARMER"}`. The overview also supplies currentUserId. The server rejects self-changes, edits to original admins, suspended accounts, direct switches between non-admin roles and unauthorised callers.

Both changes invalidate the target's access tokens, delete their outstanding refresh and account-action tokens and record the change in audit_logs in one transaction. The next authenticated request will require a new login.

The following paths are relative to /api/marketplace.

| Area | Requests |
| --- | --- |
| Products | GET and POST /products, GET /products/{id}, GET /products/search?query=, PUT /products/update/{id}, POST /products/{id}/archive and /products/{id}/reviews |
| Seller | GET /inventory, GET /sales, PUT /sales/{orderId} with status and tracking |
| Saved products | GET /wishlist and POST /wishlist/{productId} |
| Cart | GET, POST and DELETE /cart, PUT /cart/{lineId}?quantity=2, DELETE /cart/{lineId}, GET /cart/total |
| Checkout | GET /checkout, POST /orders/create with addressId, GET /orders/my-orders and /orders/{id}, POST /orders/{id}/cancel |
| Payments | POST /payments/create-order with orderId, POST /payments/verify with Razorpay response fields, POST /payments/webhook with raw body and X-Razorpay-Signature, GET /payments/{orderId} |

Registration requires username, firstName, lastName, email and password. phoneNumber is optional. Omit role for GARDENER. Explicit GARDENER is accepted for older clients. ADMIN is always rejected. FARMER requires FARMER_ENABLED=true. Invalid roles return 400. Public GET /api/features returns only the farmerEnabled boolean. Disabled seller operations return 403 for signed-in Farmers. Login uses username and password. Refresh takes refreshToken. Plant and product reads support page starting at 0 and size up to 500.

Example plant body

```json
{"name":"Basil","plantType":"HERB","plantingDate":"2026-05-10","currentStage":"SEEDLING","wateringFrequency":3,"fertilizerDays":30}
```

Record watering with `{"kind":"Water"}`. Use Fertilise for feeding, or Note with details. Add an ISO due date to schedule or snooze a task. A scheduled task with the same kind replaces its previous date. Cart additions use productId and quantity. Amounts are INR and gateway amounts are integer paise. See [Razorpay checkout](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/).
