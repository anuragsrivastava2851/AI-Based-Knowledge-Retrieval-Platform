# Creates sample documents for two domains: HR policies and Python basics.
# Run from the backend folder:  python scripts/create_sample_docs.py

from pathlib import Path

SAMPLES_DIR = Path(__file__).resolve().parents[1] / "data" / "samples"

DOCS = {
    # ------------------------- DOMAIN 1: HR -------------------------
    "hr/leave_policy.txt": r"""Leave Policy - Acme Corp

Annual Leave
Every full-time employee gets 24 paid days of annual leave per year. Leave accrues at the rate of 2 days per month. Up to 5 unused days can be carried forward to the next year. Any extra unused days lapse on 31 March.

How to Apply for Annual Leave
Apply for annual leave through the HR portal at least 3 days in advance. Open the Leave section, choose the dates, select the leave type and submit. Your manager approves or rejects the request within 48 hours. You get an email when the status changes.

Sick Leave
Employees get 12 days of sick leave per year. A medical certificate is required if the sick leave is longer than 2 consecutive days. Sick leave cannot be carried forward.

Maternity Leave
Female employees are entitled to 26 weeks of paid maternity leave. The leave can start up to 8 weeks before the expected delivery date.

Paternity Leave
Male employees are entitled to 10 working days of paid paternity leave. It must be taken within 3 months of the birth of the child.
""",
    "hr/remote_work_policy.txt": r"""Remote Work Policy - Acme Corp

Hybrid Work
Most employees follow a hybrid model. You may work remotely up to 3 days per week. Tuesday and Thursday are anchor days, and the whole team works from the office on those days.

How to Request Remote Work
Submit a remote work request through the HR portal. Choose the days you want to work from home and add a short reason. Your manager approves the request, usually within 2 working days.

Fully Remote Work
Fully remote work is allowed only with approval from your department director. It is limited to 30 days per year and is meant for special situations such as relocation or family needs.

Working Hours and Security
Core online hours are 11:00 to 16:00 on all remote days. You must connect to the company VPN and use only the company laptop for work. Do not save company files on personal devices.

Home Office Allowance
Employees get a one-time home office allowance of INR 15,000 for a desk, chair or monitor. Submit the bill through the finance portal.
""",
    "hr/expense_reimbursement.txt": r"""Expense Reimbursement Policy - Acme Corp

Who Can Claim
Employees can claim business expenses such as travel, meals and client meetings. Personal expenses are never reimbursed.

How to Submit an Expense Claim
1. Keep the original receipts for every expense.
2. Log in to the finance portal and open the Expense Claim form.
3. Enter each expense with its date, amount and category.
4. Attach scanned copies of the receipts.
5. Submit the claim. Your manager approves it, and then the finance team processes it.
Claims must be submitted within 30 days of the expense. Approved claims are paid within 10 working days in the next payroll.

Travel and Meals
During business travel the daily meal limit is INR 800. Flights must be economy class for trips shorter than 6 hours. Business class is allowed for longer trips only with VP approval. Taxi and cab rides are reimbursed with a receipt.

Rejected Claims
Claims without receipts are rejected if the amount is above INR 500. Late claims need written approval from the finance head.
""",
    # ---------------------- DOMAIN 2: PYTHON ----------------------
    "python/lists_and_tuples.txt": r"""Python Lists and Tuples

Lists
A list is an ordered collection of items. Lists are mutable, which means you can change them after creating them. A list is written with square brackets, for example my_list = [1, 2, 3].
To add an item to the end of a list, use the append() method: my_list.append(4). To add an item at a specific position, use insert(index, value). To remove an item, use remove(value) or pop().

Tuples
A tuple is also an ordered collection of items, but tuples are immutable. Once a tuple is created, you cannot add, remove or change its items. A tuple is written with parentheses, for example my_tuple = (1, 2, 3).
A tuple with one item needs a trailing comma: single = (5,). Without the comma, Python treats it as a plain number in brackets.

List vs Tuple
Use a list when the data will change. Use a tuple when the data should stay fixed. Tuples are slightly faster and use less memory, and they can be used as dictionary keys because they are immutable. Lists cannot be dictionary keys.
""",
    "python/dictionaries_and_sets.txt": r"""Python Dictionaries and Sets

Dictionaries
A dictionary stores data as key-value pairs inside curly braces, for example student = {"name": "Asha", "age": 21}. Keys must be unique and hashable, such as strings, numbers or tuples. Since Python 3.7, dictionaries remember the order in which items were inserted.
Read a value with student["name"]. If the key does not exist, this raises a KeyError. The get() method is safer: student.get("city") returns None when the key is missing, and you can pass a default value such as student.get("city", "unknown").
Add or update an item with student["city"] = "Delhi". Remove an item with pop("city") or del student["city"].

Sets
A set is an unordered collection of unique items. Duplicate values are removed automatically. Create a set with curly braces, such as {1, 2, 3}, or with set() on an iterable.
To create an empty set you must write set(). Writing {} creates an empty dictionary, not a set.
Sets support operations such as union (a | b), intersection (a & b) and difference (a - b).

Set vs Dictionary
A set holds only unique values and has no keys. A dictionary holds unique keys that each map to a value. Use a set to remove duplicates or test membership quickly, and a dictionary to look up values by key.
""",
    "python/virtual_environments.txt": r"""Python Virtual Environments

Why Use a Virtual Environment
A virtual environment is an isolated Python setup for one project. Each project gets its own packages and versions, so projects do not break each other. Always use one instead of installing everything globally.

Create and Activate
Create a virtual environment with: python -m venv venv
Activate it on Windows with: venv\Scripts\activate
Activate it on macOS or Linux with: source venv/bin/activate
When it is active, the terminal shows (venv) at the start of the line. Leave it with the command: deactivate

Install Packages
Install a single package with: pip install fastapi
Install every package listed in a requirements file with: pip install -r requirements.txt
Save the packages of your current environment into a file with: pip freeze > requirements.txt

Good Practice
Do not commit the venv folder to Git. Add it to .gitignore and share only requirements.txt.
""",
}


def main() -> None:
    for relative_path, text in DOCS.items():
        path = SAMPLES_DIR / relative_path
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            print(f"skipped (already exists): {relative_path}")
            continue
        path.write_text(text, encoding="utf-8")
        print(f"created: {relative_path}")


if __name__ == "__main__":
    main()