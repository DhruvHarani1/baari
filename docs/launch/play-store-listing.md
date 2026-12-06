# Google Play listing (draft)

**App name (30):** Baari: Clinic Token Live
**Short description (80):** Get your clinic token from home and see live when your turn is near.
**Category:** Medical · **Contains ads:** No · **In-app purchases:** No (clinics pay on the web)
**Package:** `in.baari.app` · **Website:** https://baari.in · **Privacy policy:** https://baari.in/privacy

## Full description (English)

Tired of waiting hours at the clinic? With Baari you take your token from home and watch the queue
live.

FOR PATIENTS (always free)
• Scan your clinic's QR code or open its link and take a token for today
• See "Now serving", how many people are ahead of you, and the expected wait
• Get a notification when 5, 3 and 1 people are left, and when it is your turn
• Take tokens for your parents and children from one phone
• Tap "I've arrived" or scan the desk QR when you reach the clinic
• Works in English and Hindi

FOR CLINICS AND DOCTORS
• Receptionist calls the next patient with one big NEXT button: on a phone or the desk computer
• Walk-in patients get a token and a live tracking link by SMS
• Skip, recall, pause for a break, undo a mistake within a minute
• Waiting-room TV display and daily reports
• 30-day free trial, then from ₹499/month

Baari shows only token numbers on shared screens and links. We do not collect medical records.

## Full description (Hindi)

क्लिनिक में घंटों इंतज़ार से परेशान? Baari से घर बैठे टोकन लें और कतार लाइव देखें।

मरीज़ों के लिए (हमेशा मुफ़्त)
• क्लिनिक का QR कोड स्कैन करें या लिंक खोलें और आज का टोकन लें
• "अभी नंबर", आपसे पहले कितने लोग हैं और कितना समय लगेगा, सब लाइव देखें
• 5, 3 और 1 लोग बचने पर और आपकी बारी आने पर सूचना पाएँ
• एक ही फ़ोन से माता-पिता और बच्चों के लिए टोकन लें
• क्लिनिक पहुँचकर "मैं पहुँच गया" दबाएँ या डेस्क का QR स्कैन करें

क्लिनिक और डॉक्टरों के लिए
• रिसेप्शनिस्ट एक बड़े NEXT बटन से अगले मरीज़ को बुलाएँ: फ़ोन या डेस्क कंप्यूटर पर
• वॉक-इन मरीज़ों को टोकन और SMS से लाइव ट्रैकिंग लिंक
• स्किप, दोबारा बुलाएँ, ब्रेक, एक मिनट में गलती वापस लें
• वेटिंग रूम TV डिस्प्ले और रोज़ की रिपोर्ट
• 30 दिन फ़्री ट्रायल, फिर ₹499/महीने से

## Graphics checklist

- Icon 512×512 (from `apps/baari/assets/images/icon.png`)
- Feature graphic 1024×500: teal background, big "15", text "Your turn, live."
- Phone screenshots (at least 4): clinic page, live token screen, "your turn", receptionist NEXT
- Desk/tablet screenshot: two-column queue screen

## Data safety answers

| Question                   | Answer                                                              |
| -------------------------- | ------------------------------------------------------------------- |
| Data collected             | Phone number, name (user + family members' names), app interactions |
| Shared with third parties  | No (processors only: Supabase hosting, SMS provider for OTP/links)  |
| Encrypted in transit       | Yes                                                                 |
| Users can request deletion | Yes, in the app: Settings → Delete my account                       |
| Health data                | No (no medical records; a token number is not health data)          |
| Location                   | Not collected                                                       |

## Reviewer access

Play asks for a demo login: provide a dev-project test number with a fixed OTP (see
`docs/runbooks/deploy.md` §1.3) and a demo clinic link.

## Release notes (first release)

First release of Baari: live clinic tokens for patients and a simple queue screen for clinics.
