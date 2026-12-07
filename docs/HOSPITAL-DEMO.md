# Hospital demo: a 10-minute walkthrough

Use this to show Baari to a hospital owner or administrator. It runs on a laptop browser; the same screens work on an
Android phone.

**Before the meeting (2 minutes):** open the preview site, sign in, go to **Hospital setup → Modules → Load starter
data**. This adds a price list, wards and beds, lab tests and medicines with opening stock.

## The story: one patient's day in your hospital

| #   | Screen                                     | What to do                                                                           | What to say                                                         |
| --- | ------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 1   | **Home**                                   | Show the numbers and the quick actions.                                              | "Your whole hospital on one screen, live."                          |
| 2   | **Emergency → Register casualty**          | Yellow triage, Male, 40, Ambulance, "road accident", MLC on, leave the name empty.   | "Register a casualty in 10 seconds, even before you know the name." |
| 3   | Emergency board                            | Change triage to Red: the case jumps to the top.                                     | "The sickest patient is always first."                              |
| 4   | **Patients → New patient**                 | Register "Ramesh Kulkarni", 58, phone. Print the **ID card**.                        | "Every patient gets a hospital number and a card with a QR code."   |
| 5   | **Appointments**                           | Book Ramesh with a doctor tomorrow 10:30. Try the same slot again: refused.          | "No double booking. Reception sees the whole day."                  |
| 6   | Appointment → **Arrived → Start**          | Fill vitals, complaint, diagnosis, two medicines. **Print** the prescription.        | "The doctor writes once; pharmacy and lab see it instantly."        |
| 7   | **Laboratory → New order**                 | Order CBC, collect the sample, enter results. A High value is flagged. Print.        | "Results with normal ranges and flags, printed on your letterhead." |
| 8   | **Pharmacy → Pending prescriptions**       | Dispense Ramesh's prescription; stock goes down by batch, earliest expiry first.     | "No more expired stock on the shelf."                               |
| 9   | Pharmacy → **Purchases → Order low stock** | Show the pre-filled order, receive a supplier invoice.                               | "Stock in, what you owe each supplier, all in one place."           |
| 10  | **In-patients**                            | Admit Ramesh to a bed with an advance. Add a nursing note and a charge.              | "The bed board shows every bed: free, occupied, cleaning."          |
| 11  | **Operation theatre**                      | Schedule a surgery, start, complete with notes, print the OT note.                   | "Theatre clashes are refused automatically."                        |
| 12  | In-patient → **Discharge**                 | Discharge: room charges are added automatically. Print the discharge summary.        | "Discharge in one click, bill ready."                               |
| 13  | **Billing → bill → Add insurance**         | Enter insurer/TPA, claim amount, status "Pre-auth approved". Open **Claims**.        | "Track every cashless claim from pre-auth to settlement."           |
| 14  | **Reports → Analytics**                    | Show footfall, occupancy, doctor-wise work, revenue by department. **Download CSV**. | "Know how your hospital is doing without asking anyone."            |
| 15  | **Duty roster** and **Activity log**       | Copy last week's roster; show who did what.                                          | "Who is on duty, and a record of every important change."           |
| 16  | **Clinic settings → Staff**                | Invite a nurse and a pharmacist.                                                     | "Each person sees only what their job needs."                       |

## Answers to common questions

- **Is patient data safe?** Data stays in India (Mumbai). Every table is locked by role; billing and pharmacy staff
  never see doctors' notes, and Baari's own team cannot open medical records.
- **Does it need installation?** No. It runs in any browser and on Android. Printing works from the browser.
- **Hindi?** Every screen is available in Hindi and English.
- **Our OPD queue?** The token queue (patients see their turn live on their phone) is part of the same app.
- **Price?** Hospital plan, custom from ₹2,999/month (see PLAN.md §pricing).
