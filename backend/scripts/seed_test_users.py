import asyncio
from datetime import datetime, timedelta

from pymongo import ReplaceOne

from services.database import mongo, mongo_lifespan
from services.time import IST, IST_NAME

TEST_USERS = [
    {"testId": "TEST-001", "email": "requester.test@tempsens.com", "displayName": "Requester Test", "department": "Engineering", "roles": ["requester"], "permissions": ["request:create", "request:read_own"]},
    {"testId": "TEST-002", "email": "approver.test@tempsens.com", "displayName": "Approver Test", "department": "Operations", "roles": ["approver"], "permissions": ["request:read", "request:approve", "request:reject"]},
    {"testId": "TEST-003", "email": "agent.test@tempsens.com", "displayName": "Agent Test", "department": "IT Operations", "roles": ["agent"], "permissions": ["request:read", "request:update_status"]},
    {"testId": "TEST-004", "email": "admin.test@tempsens.com", "displayName": "Admin Test", "department": "IT Governance", "roles": ["admin"], "permissions": ["request:read", "request:update_status", "request:manage_roles"]},
    {"testId": "TEST-005", "email": "mixed.test@tempsens.com", "displayName": "Mixed Role Test", "department": "SAP Support", "roles": ["requester", "approver"], "permissions": ["request:create", "request:read_own", "request:read", "request:approve", "request:reject"]},
]

FORMS = [
    ("F-01", "sap-user", "SAP User Add Form"),
    ("F-02", "sap-user-change", "SAP User Master Data Change Request Form"),
    ("F-03", "sap-customer", "SAP Customer Add Form"),
    ("F-04", "sap-authorization", "SAP Authorization Issue / Access Error Request Form"),
    ("F-05", "sap-exit", "SAP Employee Exit / User Deactivation & Replacement Form"),
    ("F-06", "sap-account-support", "SAP User Account Support Request Form"),
    ("F-07", "sap-emergency-access", "SAP Temporary / Emergency Access Request Form"),
    ("F-08", "sap-access-review", "SAP Periodic User Access Review / Revalidation Form"),
    ("F-09", "sap-material", "SAP Material Add Form"),
    ("F-10", "sap-vendor", "SAP Vendor Add Form"),
]

WORKFLOW = {
    "Submitted": ("Intake", "Validation", "Agent validation is pending"),
    "In progress": ("Processing", "Approval", "Approver review is pending"),
    "Completed": ("Completed", "Closed", "No further action"),
    "Rejected": ("Rejected", "Correction", "Requester must correct and resubmit"),
}

MOCK_FORM_DETAILS = {
    "sap-user": {
        "priority": "Normal", "initiatedBy": "Department Head", "initiatorName": "Priya Sharma",
        "initiatorEmployeeCode": "TS-1042", "initiatorDepartment": "Engineering",
        "initiatorEmail": "priya.sharma@tempsens.com", "employeeCode": "TS-2187",
        "employeeName": "Arun Kumar", "employeeCompany": "Tempsens Instruments India Pvt. Ltd.",
        "plantCodeOne": "JAIPUR", "employeeDepartment": "Engineering",
        "employeeDesignation": "Design Engineer", "reportingManager": "Rakesh Mehta",
        "officialEmail": "arun.kumar@tempsens.com", "officialMobile": "9876543210",
        "sapSystems": ["QAS", "PRD"], "sapModules": ["MM", "SD"], "referenceUser": "AKUMAR01",
        "requiredAccess": "Partial Access", "tcodes": "ME21N, ME23N, VA01",
        "remarks": "Access required for purchase-order and sales-order processing.",
        "departmentHeadName": "Rakesh Mehta", "departmentHeadEmail": "rakesh.mehta@tempsens.com",
    },
    "sap-user-change": {
        "employeeCode": "TS-2187", "employeeName": "Arun Kumar", "sapUserId": "AKUMAR01",
        "changeType": "Role change", "currentDetails": "Sales display role in PRD.",
        "requestedDetails": "Add purchasing coordinator role for plant JAIPUR.",
        "reason": "Employee has taken on purchasing coordination duties.",
        "managerEmail": "rakesh.mehta@tempsens.com",
    },
    "sap-customer": {
        "reportingManager": "Rakesh Mehta", "designation": "Sales Executive",
        "employeeDepartment": "Sales", "employeeCompany": "Tempsens Instruments India Pvt. Ltd.",
        "bpRole": "Customer", "groupingCode": "Domestic customer", "nameOne": "Apex Industrial Systems",
        "nameTwo": "Jaipur Branch", "careOf": "Accounts Payable", "streetHouseNumber": "42 Industrial Area",
        "city": "Jaipur", "postalCode": "302013", "country": "India", "regionOne": "Rajasthan",
        "mobileNumber": "9876501234", "email": "accounts@apexindustrial.example", "language": "English",
        "gstNumber": "08AABCA1234F1Z5", "pan": "AABCA1234F", "bpType": "Business customer",
        "industrySector": "Manufacturing", "reconciliationAccount": "Sundry Debtors",
        "distribution": "Domestic", "salesDistrict": "Jaipur", "currency": "INR",
        "salesRepresentative": "1042",
    },
    "sap-authorization": {
        "employeeName": "Neha Singh", "sapUserId": "NSINGH02", "system": "PRD",
        "issueType": "Authorization error", "transaction": "ME23N",
        "errorMessage": "You are not authorized to use transaction ME23N.",
        "businessImpact": "Purchase-order review is blocked for the production planning team.",
        "contactEmail": "neha.singh@tempsens.com",
    },
    "sap-exit": {
        "employeeCode": "TS-1944", "employeeName": "Vikram Patel", "lastWorkingDay": "2026-09-30",
        "action": "Deactivate and create replacement", "replacementEmployee": "Kunal Shah",
        "replacementCode": "TS-2311", "managerEmail": "rakesh.mehta@tempsens.com",
        "remarks": "Disable access at end of the last working day and transfer required roles.",
    },
    "sap-account-support": {
        "employeeCode": "TS-2187", "employeeName": "Arun Kumar", "sapUserId": "AKUMAR01",
        "issueType": "Locked account", "officialEmail": "arun.kumar@tempsens.com",
        "description": "Account locked after repeated password attempts; access is needed for month-end processing.",
    },
    "sap-emergency-access": {
        "requesterName": "Priya Sharma", "sapUserId": "PSHARMA01", "systems": ["PRD"],
        "accessRequired": "Temporary FI posting access for month-end correction.",
        "startTime": "2026-09-10T18:00", "endTime": "2026-09-11T08:00",
        "reason": "Urgent correction is required before the financial-close cut-off.",
        "approverEmail": "approver.test@tempsens.com",
    },
    "sap-access-review": {
        "reviewerName": "Rakesh Mehta", "reviewPeriod": "Q3 FY 2026-27",
        "employeeCode": "TS-2187", "employeeName": "Arun Kumar", "sapUserId": "AKUMAR01",
        "system": "PRD", "accessDecision": "Retain access",
        "comments": "Access remains appropriate for the employee's current purchasing duties.",
        "reviewerEmail": "rakesh.mehta@tempsens.com",
    },
    "sap-material": {
        "materialDescription": "PT100 Temperature Sensor Assembly", "materialType": "Finished product",
        "baseUnit": "EA", "plant": "JAIPUR / FG01", "purchasingGroup": "SEN",
        "specification": "Class A PT100, 3-wire, stainless-steel probe, 150 mm insertion length.",
    },
    "sap-vendor": {
        "vendorName": "Precision Components Pvt. Ltd.", "vendorGroup": "Domestic supplier",
        "contactName": "Sandeep Jain", "contactEmail": "sales@precisioncomponents.example",
        "phone": "0141-2456789", "address": "Plot 18, Sitapura Industrial Area, Jaipur 302022",
        "taxDetails": "GSTIN 08AABCP7890K1Z2; PAN AABCP7890K",
        "bankDetails": "HDFC Bank, Sitapura Branch; account verification pending.",
    },
}


def build_requests() -> tuple[list[dict], list[dict]]:
    base_time = datetime(2026, 9, 1, 8, 0, tzinfo=IST)
    statuses = ["Completed", "In progress", "Submitted", "Rejected"]
    requests = []
    audit_logs = []

    for index, (form_id, slug, title) in enumerate(FORMS):
        for copy_number in range(2):
            request_number = index * 2 + copy_number + 1
            request_id = f"TS-MOCK-{request_number:03d}"
            status = statuses[(index + copy_number) % len(statuses)]
            requester = TEST_USERS[index % len(TEST_USERS)]
            agent = TEST_USERS[2]
            approver = TEST_USERS[1 if index % 2 == 0 else 4]
            created_at = base_time - timedelta(days=index * 2 + copy_number, hours=index * 3)
            submitted_at = created_at + timedelta(minutes=12)
            started_at = submitted_at + timedelta(hours=2) if status != "Submitted" else None
            completed_at = started_at + timedelta(hours=4 + index) if status == "Completed" else None
            current_stage, next_stage, next_action = WORKFLOW[status]
            request = {
                "id": request_id,
                "seeded": True,
                "recordedTimezone": IST_NAME,
                "title": title,
                "category": "SAP",
                "slug": slug,
                "status": status,
                "priority": "Urgent" if index % 5 == 0 else "Normal",
                "requesterId": requester["testId"],
                "requesterEmail": requester["email"],
                "assignedAgentId": agent["testId"],
                "approverId": approver["testId"],
                "createdAt": created_at,
                "submittedAt": submitted_at,
                "startedAt": started_at,
                "completedAt": completed_at,
                "dueAt": submitted_at + timedelta(hours=24 + index),
                "currentStage": current_stage,
                "nextStage": next_stage,
                "nextAction": next_action,
                "actionTaken": "Request accepted and routed to the SAP queue" if status != "Rejected" else "Rejected after duplicate or incomplete data check",
                "slaHours": 24 + index,
                "durationHours": round((completed_at - submitted_at).total_seconds() / 3600, 2) if completed_at else None,
                "details": {**MOCK_FORM_DETAILS[slug], "testScenario": f"Scenario {request_number:03d}"},
                "formData": {**MOCK_FORM_DETAILS[slug], "testScenario": f"Scenario {request_number:03d}", "businessUnit": requester["department"], "reviewRequired": index % 2 == 0},
            }
            requests.append(request)

            events = [("request.created", requester, "requester", None, "Submitted")]
            if status in {"In progress", "Completed", "Rejected"}:
                events.append(("request.processing_started", agent, "agent", "Submitted", "In progress"))
            if status == "Completed":
                events.append(("request.completed", agent, "agent", "In progress", "Completed"))
            if status == "Rejected":
                events.append(("request.rejected", approver, approver["roles"][0], "In progress", "Rejected"))
            for event_index, (action, actor, actor_role, from_status, to_status) in enumerate(events):
                audit_logs.append({
                    "eventId": f"AUDIT-{request_number:03d}-{event_index + 1:02d}",
                    "seeded": True,
                    "requestId": request_id,
                    "action": action,
                    "actorUserId": actor["testId"],
                    "actorRole": actor_role,
                    "fromStatus": from_status,
                    "toStatus": to_status,
                    "timestamp": submitted_at + timedelta(hours=event_index * 2),
                    "source": "mock-seed",
                        "recordedTimezone": IST_NAME,
                    "details": {"formId": form_id, "reason": next_action if action.endswith("rejected") else "Workflow event recorded"},
                })
    return requests, audit_logs


async def seed() -> None:
    async with mongo_lifespan():
        database = mongo.require_database()
        await database["requests"].delete_many({"seeded": True})
        await database["audit_logs"].delete_many({"seeded": True})

        for user in TEST_USERS:
            await database["users"].update_one(
                {"testId": user["testId"]},
                {"$set": {**user, "seeded": True}},
                upsert=True,
            )
        await database["form_catalog"].bulk_write([
            ReplaceOne(
                {"slug": slug},
                {"formId": form_id, "slug": slug, "title": title, "category": "SAP", "active": True, "seeded": True},
                upsert=True,
            )
            for form_id, slug, title in FORMS
        ])
        requests, audit_logs = build_requests()
        await database["requests"].insert_many(requests)
        await database["audit_logs"].insert_many(audit_logs)
        print(f"Seeded {len(TEST_USERS)} users, {len(FORMS)} forms, {len(requests)} requests, and {len(audit_logs)} audit events")


if __name__ == "__main__":
    asyncio.run(seed())
