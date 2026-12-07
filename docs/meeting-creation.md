# Meeting Creation & Email Notifications

Creating a meeting (an *activity instance*) saves it and automatically emails the people involved. The email content can be left as the default format or customised per meeting. Separate mail endpoints are available for sending fully custom emails at any time.

---

## 1. Create a meeting

```
POST /api/activity-instances
```

**Headers**

| Header | Value |
|---|---|
| `Authorization` | `Bearer <JWT token from /api/auth/login>` |
| `Content-Type` | `application/json` |

The logged-in user must have the role `manager` or `admin`.

### Request body

| Field | Type | Required | Description |
|---|---|---|---|
| `activity_id` | string (ObjectId) | Yes | The activity this meeting belongs to. The activity's **title** and **description** are used in the email. |
| `start_time` | ISO 8601 date-time | Yes | Meeting start, e.g. `2026-10-12T09:00:00Z`. |
| `end_time` | ISO 8601 date-time | Yes | Meeting end. Must be after `start_time`. |
| `actual_start_time` | ISO 8601 date-time | No | Actual start time. |
| `actual_end_time` | ISO 8601 date-time | No | Actual end time. |
| `status` | string | No | `Scheduled` (default), `In Progress`, `Completed`, `Canceled`. |
| `notes` | string | No | Notes stored on the meeting. |
| `notify_emails` | string[] | No | Extra addresses to email, in addition to the default recipients. |
| `email_subject` | string | No | Overrides the default subject `Meeting: <title>`. |
| `email_message` | string | No | A personal note shown above the meeting details. |
| `email_template` | string | No | A fully custom email body. See [Custom template](#custom-template). |

The `email_*` and `notify_emails` fields only shape the email. They are not saved on the meeting.

### Who receives the email

- The activity's **focal person**
- The **user who created the meeting**
- Every address in `notify_emails`

Addresses are lower-cased, duplicates are removed and invalid addresses are skipped.

### Default email format

With no `email_template`, the email looks like this:

```
<email_message, if given>

Weekly Sync                     ← title of meeting
Review progress for the week    ← meeting description
10:00 AM - 11:00 AM             ← start time & end time
Monday, October 12, 2026        ← meeting date
```

An HTML version with the same content is sent alongside the plain-text version.

### Custom template

`email_template` replaces the whole body. Use these placeholders anywhere in it:

| Placeholder | Value |
|---|---|
| `{{title}}` | Activity title |
| `{{description}}` | Activity description |
| `{{startTime}}` | Start time, e.g. `10:00 AM` |
| `{{endTime}}` | End time, e.g. `11:00 AM` |
| `{{date}}` | Meeting date, e.g. `Monday, October 12, 2026` |
| `{{message}}` | The `email_message` value |

Line breaks (`\n`) become `<br>` in the HTML version. Values are HTML-escaped. Unknown placeholders are left as written.

### Examples

**Default format**

```json
{
  "activity_id": "6710a1f2c3d4e5f6a7b8c9d0",
  "start_time": "2026-10-12T09:00:00Z",
  "end_time": "2026-10-12T10:00:00Z"
}
```

**Default format with a note and extra guests**

```json
{
  "activity_id": "6710a1f2c3d4e5f6a7b8c9d0",
  "start_time": "2026-10-12T09:00:00Z",
  "end_time": "2026-10-12T10:00:00Z",
  "email_message": "Please come with your weekly reports.",
  "notify_emails": ["guest@example.com", "hr@example.com"]
}
```

**Fully custom email**

```json
{
  "activity_id": "6710a1f2c3d4e5f6a7b8c9d0",
  "start_time": "2026-10-12T09:00:00Z",
  "end_time": "2026-10-12T10:00:00Z",
  "email_subject": "You're invited: Weekly Sync",
  "email_template": "Hello team,\n\nYou are invited to {{title}} on {{date}}, from {{startTime}} to {{endTime}}.\n\nAgenda: {{description}}\n\nSee you there!"
}
```

### Response — `201 Created`

```json
{
  "success": true,
  "message": "Activity instance created successfully",
  "data": {
    "_id": "6710b2...",
    "activity_id": { "_id": "6710a1...", "title": "Weekly Sync", "description": "Review progress for the week" },
    "start_time": "2026-10-12T09:00:00.000Z",
    "end_time": "2026-10-12T10:00:00.000Z",
    "status": "Scheduled",
    "created_by": { "_id": "...", "username": "jdoe", "email": "jdoe@example.com" }
  },
  "emailNotification": {
    "sent": 3,
    "failed": 0,
    "recipients": ["focal@example.com", "jdoe@example.com", "guest@example.com"]
  }
}
```

The meeting is created even if the email fails. Check `emailNotification` to see the outcome:

| Field | Meaning |
|---|---|
| `sent` | Number of emails sent successfully |
| `failed` | Number of emails that failed |
| `recipients` | Addresses the email was sent to |
| `error` | Present only if the notification step itself failed |

### Errors

| Status | When |
|---|---|
| `400` | `Validation failed`: missing or invalid `activity_id`, `start_time` or `end_time` |
| `400` | `Time conflict with existing activity instance`: overlaps another meeting of the same activity |
| `401` | Missing, invalid or expired token |
| `403` | User is not a `manager` or `admin` |
| `404` | `Activity not found` |
| `500` | Server error |

---

## 2. Send a custom email (any time)

These endpoints send email independently of meeting creation.

### Single recipient

```
POST /api/mail/send-email
```

| Field | Type | Required | Description |
|---|---|---|---|
| `to` | string | Yes | Recipient address |
| `subject` | string | Yes, unless `meeting` is given | Subject line |
| `text` | string | One of `text` / `html` / `meeting` | Plain-text body |
| `html` | string | One of `text` / `html` / `meeting` | HTML body |
| `meeting` | object | No | Builds the body in the meeting format (see below) |
| `message` | string | No | Note shown above the meeting details (with `meeting`) |
| `template` | string | No | Custom template using the same placeholders as above (with `meeting`) |
| `category` | string | No | Mailtrap category label |

**Fully custom email**

```json
{
  "to": "someone@example.com",
  "subject": "Office closed on Friday",
  "text": "Hi all, the office will be closed this Friday.",
  "html": "<p>Hi all, the office will be <strong>closed</strong> this Friday.</p>"
}
```

**Meeting format without creating a meeting**

```json
{
  "to": "someone@example.com",
  "meeting": {
    "title": "Weekly Sync",
    "description": "Review progress",
    "start_time": "2026-10-12T09:00:00Z",
    "end_time": "2026-10-12T10:00:00Z",
    "date": "2026-10-12",
    "timezone": "Africa/Lagos"
  }
}
```

`meeting.title`, `meeting.start_time` and `meeting.end_time` are required. `description`, `date` (defaults to the start date) and `timezone` are optional. Any `subject`, `text` or `html` you send takes priority over the generated content.

### Multiple recipients

```
POST /api/mail/send-many-email
```

Same fields as above, but with `recipients` (array of addresses, max 50 per request) in place of `to`. The response reports successes, failures and skipped invalid addresses.

---

## 3. Configuration (`.env`)

| Variable | Purpose |
|---|---|
| `MAILTRAP_API_TOKEN` | Mailtrap sending API token |
| `EMAIL_FROM_EMAIL` | Sender address |
| `EMAIL_FROM_NAME` | Sender display name |
| `EMAIL_TIMEZONE` | Time zone for times and dates in emails, e.g. `Africa/Lagos`. Without it, the server's own time zone is used. |
