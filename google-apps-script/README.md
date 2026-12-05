# Website content backend

This content API extends the existing Plan Your Visit Apps Script Web App. Keep
the current visitor `doPost` implementation and deployment URL. Add the `.gs`
files in this folder to that same Apps Script project, then deploy a new version
of its existing Web App deployment.

## Spreadsheet setup

1. Use the private central Google Spreadsheet already used for visitor
   registrations, or create a private spreadsheet named `TSWC Website Database`
   for all website content and visitor registrations. Do not rename an
   existing workbook just for this feature.
2. Keep content and Plan Your Visit pointed at the same private spreadsheet.
   Set `TSWC_SPREADSHEET_ID` to the same ID as the existing
   `VISITOR_SPREADSHEET_ID`, or leave it unset to reuse that existing property
   (or the spreadsheet bound to the script). Do not change the visitor
   spreadsheet property unless intentionally changing where visitor
   registrations are stored.
3. In the Apps Script editor, run `initializeContentDatabase()` once and approve
   the requested spreadsheet access. It creates any missing content tabs and
   the `Website_Visitor_Logs` tab with its analytics headers and formatting; it
   does not clear or replace existing rows or unrelated tabs.
4. Keep `Settings.Timezone` set to `Africa/Lagos` and set the Apps Script
   project timezone to `Africa/Lagos` in Project Settings. The initializer
   applies the Settings timezone to the spreadsheet.
5. Manage public content in `Daily_Verses`, `Devotionals`, `Announcements`, and
   `Settings`. Use Draft, Scheduled, Published, or Archived status values as
   appropriate. Dates should be entered as spreadsheet dates in the configured
   timezone.

The four content tabs and their exact columns are defined in
`ContentConfig.gs`. `Settings` uses `Setting` and `Value` columns; missing
default keys are added without changing existing values.

## Triggers and validation

Run `validateContentSheets()` to return/log missing required fields, duplicate
IDs, duplicate non-draft/non-archived publication dates, and invalid
announcement date ranges. Run `systemHealthCheck()` to inspect spreadsheet
binding and timezones. Run `installContentTriggers()` once to install daily
content checks, expiry reporting, and a spreadsheet edit trigger that
invalidates cached content when a content tab is changed. The API itself checks
dates and status on every request, so public visibility does not depend on
triggers. Expired announcements are excluded automatically; the expiry task
does not mutate or delete content.

## Web App deployment and actions

Deploy the existing project as a Web App, executing as the script owner, with
public access set to **Anyone**. Deploy a new version to the existing Web App
deployment after adding the router. This preserves the endpoint used by Plan
Your Visit. The frontend URL is centrally configured in `js/api.js`.

Public GET requests use:

- `?action=getDailyVerse`
- `?action=getTodayDevotional`
- `?action=getDevotionalById&id=DEV001`
- `?action=getDevotionalArchive&page=1&month=2026-12&year=2026&q=hope`
- `?action=getAnnouncements`
- `?action=getAnnouncementById&id=ANN001`
- `?action=getPublicSettings`

The archive page size defaults to `Settings.Default_Archive_Page_Size` and is
capped at 50. No public action writes to the spreadsheet. The existing Plan
Your Visit form continues to POST `text/plain;charset=utf-8` JSON through its
original submission handler.

## Publishing content

Set a verse or devotional to `Scheduled` and enter its future `Publish_Date`;
the API makes it eligible on that calendar date using `Africa/Lagos`. Only one
non-draft/non-archived verse or devotional should be assigned to any date.
`validateContentSheets()` reports duplicates. Published and archived
devotionals dated today or earlier remain in the archive; archived content is
not selected as today's devotional. Announcements are shown only inside their
inclusive start/end date range.

The spreadsheet must remain private. Do not put its ID or editor URL in
frontend code; the ID belongs only in Apps Script Script Properties.

## Anonymous website activity

The shared website activity logger batches page views and selected feature
interactions and POSTs them to the existing Web App using the
`logWebsiteActivity` action. It uses the same spreadsheet selected by
`contentSpreadsheet_()` and creates `Website_Visitor_Logs` automatically if
needed. `initializeContentDatabase()` can also create and format the tab.
Existing headers are checked before use; incompatible headers cause an explicit
error rather than being overwritten.

The analytics tab has these columns, in order:

`Log_ID`, `Session_ID`, `Visitor_ID`, `Visit_Date`, `Visit_Time`, `Timestamp`,
`Page_Name`, `Page_URL`, `Referrer`, `Activity_Type`, `Activity_Details`,
`Device_Type`, `Browser`, `Operating_System`, `Screen_Size`, `Language`,
`Session_Start`, `Session_End`, `Time_On_Page`, `Campaign_Source`.

The browser sends random anonymous IDs, page paths without query strings,
referrer origins, selected UTM labels, and coarse browser/device metadata. It
does not send form answers, passwords, private messages, payment details, IP
addresses, or precise location data. Duplicate event IDs are filtered during
the Apps Script cache window, and batches are limited to 20 events. The
website's `privacy.html` describes the analytics and browser storage used.

The new Apps Script files and the `doPost` action branch must be added to the
existing Apps Script project and deployed as a new version of its existing Web
App deployment. No second deployment URL or spreadsheet is required.
