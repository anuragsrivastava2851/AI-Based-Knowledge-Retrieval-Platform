"""Generates the sample knowledge bases used for M1.4 validation.

Domain A (HR / company policy):  DOCX + PDF
Domain B (product / support):    TXT + CSV

Run from the repo root:  python scripts/generate_sample_data.py
All companies and products below are fictional.
"""
import csv
import os

import docx
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer

ROOT = os.path.join(os.path.dirname(__file__), "..", "data")
HR = os.path.join(ROOT, "hr_policy")
PROD = os.path.join(ROOT, "product_support")
os.makedirs(HR, exist_ok=True)
os.makedirs(PROD, exist_ok=True)


# ---------------------------------------------------------------- DOCX helpers
def make_docx(path, title, sections, table=None):
    d = docx.Document()
    d.add_heading(title, 0)
    for heading, paras in sections:
        d.add_heading(heading, 1)
        for p in paras:
            d.add_paragraph(p)
    if table:
        header, rows = table
        t = d.add_table(rows=1, cols=len(header))
        t.style = "Table Grid"
        for i, h in enumerate(header):
            t.rows[0].cells[i].text = h
        for r in rows:
            cells = t.add_row().cells
            for i, v in enumerate(r):
                cells[i].text = v
    d.save(path)


# ---------------------------------------------------------------- PDF helper
def make_pdf(path, title, pages):
    styles = getSampleStyleSheet()
    story = [Paragraph(title, styles["Title"]), Spacer(1, 12)]
    for pi, page in enumerate(pages):
        for heading, paras in page:
            story.append(Paragraph(heading, styles["Heading2"]))
            for p in paras:
                story.append(Paragraph(p, styles["BodyText"]))
                story.append(Spacer(1, 6))
        if pi < len(pages) - 1:
            story.append(PageBreak())
    SimpleDocTemplate(path, pagesize=A4).build(story)


# =============================================================== DOMAIN A: HR
make_docx(
    os.path.join(HR, "Leave_Policy.docx"),
    "Nexora Technologies: Leave Policy",
    [
        ("1. Casual Leave", [
            "Every employee gets 12 days of casual leave per year. Casual leave cannot be carried forward to the next year, and no more than 3 consecutive days may be taken at one time.",
        ]),
        ("2. Sick Leave", [
            "Every employee gets 10 days of sick leave per year. A medical certificate is required if sick leave is taken for more than 2 consecutive days. Unused sick leave can be carried forward, up to a maximum balance of 30 days.",
        ]),
        ("3. Earned Leave", [
            "Earned leave accrues at 1.5 days per month, which is 18 days per year. Up to 45 days of earned leave can be carried forward. Unused earned leave can be encashed at the time of resignation or retirement.",
        ]),
        ("4. Maternity and Paternity Leave", [
            "Maternity leave is 26 weeks of paid leave. Paternity leave is 10 working days of paid leave, which must be taken within 6 months of the child's birth.",
        ]),
        ("5. How to Apply for Leave", [
            "Log in to the PeopleHub portal, open the Leave menu, choose Apply Leave, select the leave type and dates, and submit the request for manager approval. Managers must respond within 2 working days.",
            "Leave of more than 3 days must be applied for at least 7 days in advance. In an emergency, inform your manager by phone before 10:00 AM on the day of absence and apply in PeopleHub afterwards.",
        ]),
        ("6. Compensatory Off", [
            "Employees who work on a public holiday or weekend with manager approval receive one compensatory off day, which must be used within 60 days.",
        ]),
    ],
    table=(
        ["Leave type", "Days per year", "Carry forward"],
        [
            ["Casual leave", "12", "Not allowed"],
            ["Sick leave", "10", "Up to 30 days"],
            ["Earned leave", "18", "Up to 45 days"],
        ],
    ),
)

make_docx(
    os.path.join(HR, "WFH_Policy.docx"),
    "Nexora Technologies: Work From Home Policy",
    [
        ("1. Eligibility", [
            "Work from home is available to employees who have completed their 6-month probation period. Employees may work from home up to 2 days per week.",
        ]),
        ("2. How to Request Work From Home", [
            "Submit a work from home request in the PeopleHub portal at least 1 day in advance. The request needs approval from your reporting manager.",
        ]),
        ("3. Availability Rules", [
            "While working from home, employees must be reachable on Microsoft Teams during core hours of 10:00 AM to 4:00 PM, and must attend all scheduled meetings with their camera on.",
        ]),
        ("4. Internet Allowance", [
            "Employees approved for work from home receive an internet allowance of Rs 1,000 per month, paid with the monthly salary.",
        ]),
        ("5. Fully Remote Work", [
            "Working fully remotely, meaning more than 2 days per week, requires written approval from the Vice President of the department.",
        ]),
    ],
)

make_pdf(
    os.path.join(HR, "Employee_Handbook.pdf"),
    "Nexora Technologies: Employee Handbook",
    [
        [
            ("1. Working Hours", [
                "Office hours are 9:30 AM to 6:30 PM, Monday to Friday, with a one-hour lunch break. Saturdays and Sundays are weekly offs.",
            ]),
            ("2. Probation and Notice Period", [
                "All new employees serve a probation period of 6 months. During probation, the notice period is 15 days. After confirmation, the notice period is 60 days.",
            ]),
            ("3. Public Holidays", [
                "The company observes 12 public holidays per year. The holiday list is published in January on PeopleHub.",
            ]),
        ],
        [
            ("4. Dress Code", [
                "The dress code is business casual from Monday to Thursday. Friday is casual dress day.",
            ]),
            ("5. Code of Conduct and Anti-Harassment", [
                "Nexora has zero tolerance for harassment or discrimination. To raise a harassment complaint, write to the Internal Committee at ic@nexora.example. All complaints are handled confidentially and acknowledged within 3 working days.",
            ]),
        ],
        [
            ("6. Performance Reviews and Bonus", [
                "Performance reviews take place twice a year, in April and in October. The annual performance bonus is up to 10% of base salary, depending on the rating.",
            ]),
            ("7. Health Insurance", [
                "Group health insurance gives a cover of Rs 5 lakh for the employee and their immediate family. Coverage starts on the date of joining.",
            ]),
            ("8. Laptop Policy", [
                "Every employee receives a company laptop. Laptops are replaced every 4 years, or earlier if they fail beyond repair.",
            ]),
        ],
    ],
)

make_pdf(
    os.path.join(HR, "Expense_Policy.pdf"),
    "Nexora Technologies: Travel and Expense Reimbursement Policy",
    [
        [
            ("1. Submitting a Claim", [
                "Submit expense claims in the ExpenseDesk portal within 30 days of the expense. Attach a receipt for every expense above Rs 500. Approved claims are reimbursed within 10 working days.",
            ]),
            ("2. Approval Limits", [
                "Your manager can approve claims up to Rs 25,000. Claims above Rs 25,000 must also be approved by the Finance Head.",
            ]),
        ],
        [
            ("3. Travel Allowances", [
                "The daily meal allowance for domestic travel is Rs 800. Air travel is by economy class. If you use your personal car for official travel, the mileage rate is Rs 12 per km.",
            ]),
            ("4. Hotel Limits", [
                "The hotel limit is Rs 6,000 per night in metro cities (Delhi, Mumbai, Bengaluru, Chennai, Kolkata, Hyderabad) and Rs 4,000 per night in all other cities.",
            ]),
        ],
    ],
)

# ========================================================== DOMAIN B: PRODUCT
with open(os.path.join(PROD, "Product_FAQ.txt"), "w", encoding="utf-8") as f:
    f.write("""BrightHome Aurora Smart Home: Frequently Asked Questions

WARRANTY
The Aurora Hub comes with a 2 years warranty from the date of purchase. Accessories such as cameras, sensors and plugs have a 6 months warranty. Water damage and physical damage are not covered by the warranty.

RETURNS AND REFUNDS
You can return any product within 30 days of delivery if it is in its original packaging. Refunds are issued to the original payment method within 7 business days after we receive the product.

SHIPPING
Standard shipping takes 5 to 7 business days. Express shipping takes 2 business days. Shipping is free for orders above Rs 2,000.

COMPATIBILITY
The Aurora Hub works with Amazon Alexa and Google Assistant. It connects to both 2.4 GHz and 5 GHz Wi-Fi networks. The Aurora Hub Pro supports up to 64 connected devices, and the Aurora Hub Basic supports up to 32 devices. The Aurora Hub Pro has a battery backup that lasts 8 hours during a power cut.

MOBILE APP
The BrightHome app is available for iOS 15 and above and Android 10 and above.

CUSTOMER SUPPORT
Chat support is available 24x7 in the BrightHome app. Phone support is available Monday to Saturday from 9 AM to 8 PM on 1800-555-0142. You can also email support@brighthome.example.

AURORA CLOUD SUBSCRIPTION PLANS
Aurora Cloud Basic is free and keeps 7 days of video history.
Aurora Cloud Plus costs Rs 199 per month and keeps 30 days of video history.
Aurora Cloud Pro costs Rs 499 per month, keeps 90 days of video history and supports 4K recording.
""")

with open(os.path.join(PROD, "Troubleshooting_Guide.txt"), "w", encoding="utf-8") as f:
    f.write("""BrightHome Aurora Hub: Troubleshooting Guide

FACTORY RESET
To factory reset the Aurora Hub, press and hold the reset button on the back for 10 seconds until the LED blinks blue. Release the button and wait 2 minutes for the hub to restart. A factory reset removes all paired devices and saved Wi-Fi settings.

WI-FI CONNECTION PROBLEMS
If the LED is amber, the hub has no internet connection. Restart your router, move the hub within 10 metres of the router, and run the setup again in the BrightHome app.

UPDATING THE FIRMWARE
Open the BrightHome app, go to Device Settings, tap Firmware and then tap Update. Do not unplug the hub for 15 minutes while the update is running.

PAIRING A NEW DEVICE
In the BrightHome app tap Add Device and scan the QR code on the device. Keep the new device within 2 metres of the hub during pairing.

OVERHEATING
Keep at least 10 cm of free space around the hub. Do not place it near a heater or in direct sunlight.

ERROR CODES
E21 means Wi-Fi authentication failed. Check the Wi-Fi password and re-enter it in the app.
E34 means the cloud service cannot be reached. Check your internet connection and try again after 5 minutes.
E50 means the firmware is corrupted. Contact customer support for a replacement.

VOICE ASSISTANT NOT RESPONDING
Unlink the Aurora skill in the Alexa or Google Home app and link your BrightHome account again.
""")

rows = [
    ["Aurora Hub Basic", "AH-100", 4999, 24, "2.4 GHz", 0, 32, "White"],
    ["Aurora Hub Pro", "AH-200", 8999, 24, "2.4 GHz and 5 GHz", 8, 64, "Graphite"],
    ["Aurora Camera Lite", "AC-10", 2499, 6, "2.4 GHz", 0, 1, "White"],
    ["Aurora Camera 4K", "AC-40", 6499, 6, "2.4 GHz and 5 GHz", 0, 1, "Black"],
    ["Aurora Door Sensor", "AS-05", 999, 6, "Zigbee", 0, 1, "White"],
    ["Aurora Smart Plug", "AP-02", 799, 6, "2.4 GHz", 0, 1, "White"],
]
with open(os.path.join(PROD, "Products.csv"), "w", encoding="utf-8", newline="") as f:
    w = csv.writer(f)
    w.writerow(["Product", "Model", "Price_INR", "Warranty_Months", "Connectivity",
                "Battery_Backup_Hours", "Max_Devices", "Colour"])
    w.writerows(rows)

print("Sample data written to", os.path.abspath(ROOT))
