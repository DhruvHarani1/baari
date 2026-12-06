import type { Messages } from './en';

/** Hindi. TypeScript fails the build if any key from English is missing. */
export const hi: Messages = {
  'app.name': 'बारी',
  'app.tagline': 'घर बैठे अपनी बारी देखो',

  'language.choose': 'अपनी भाषा चुनें',
  'language.en': 'English',
  'language.hi': 'हिन्दी',

  'auth.phone.title': 'अपना मोबाइल नंबर डालें',
  'auth.phone.hint': 'हम आपको 6 अंकों का OTP भेजेंगे',
  'auth.phone.invalid': 'कृपया सही 10 अंकों का मोबाइल नंबर डालें',
  'auth.phone.continue': 'OTP भेजें',
  'auth.consent':
    'आगे बढ़कर आप नियम और गोपनीयता नीति से सहमत होते हैं। आपका नंबर सिर्फ़ क्लिनिक की कतार और सूचना के लिए इस्तेमाल होगा।',

  'mode.patient': 'मरीज़',
  'mode.clinic': 'क्लिनिक',
  'mode.switchToClinic': 'क्लिनिक मोड पर जाएँ',
  'mode.switchToPatient': 'मरीज़ मोड पर जाएँ',

  'patient.home.title': 'मेरे टोकन',
  'patient.home.empty': 'कोई चालू टोकन नहीं। कतार में जुड़ने के लिए क्लिनिक का QR कोड स्कैन करें।',
  'patient.home.scan': 'क्लिनिक QR स्कैन करें',

  'token.nowServing': 'अभी चल रहा है',
  'token.yours': 'आपका टोकन',
  'token.ahead': 'आपसे पहले',
  'token.aheadCount': 'आपसे पहले {count} लोग',
  'token.yourTurn': 'आपकी बारी आ गई! कृपया अंदर जाएँ।',
  'token.estimate': 'लगभग {min}–{max} मिनट',
  'token.estimateSoon': 'बस थोड़ी देर में',
  'token.arrived': 'मैं पहुँच गया/गई',
  'token.arrivedDone': 'पहुँच गए ✓',
  'token.cancel': 'टोकन रद्द करें',
  'token.notifyAt': 'मुझे सूचना दें जब',
  'token.paused': 'डॉक्टर ब्रेक पर हैं',
  'token.lastUpdated': '{time} पर अपडेट',
  'token.trackTitle': 'टोकन की लाइव स्थिति',

  'clinic.queue.next': 'अगला',
  'clinic.queue.calls': '#{token} को बुलाएँ',
  'clinic.queue.nobody': 'कोई इंतज़ार में नहीं',
  'clinic.queue.waiting': 'इंतज़ार में',
  'clinic.queue.now': 'अभी',
  'clinic.queue.walkin': '+ वॉक-इन',
  'clinic.queue.undo': 'वापस लें',
  'clinic.queue.pause': 'रोकें',
  'clinic.queue.resume': 'फिर शुरू करें',
  'clinic.queue.atHome': 'घर पर',
  'clinic.queue.arrived': 'पहुँच गए',
  'clinic.queue.skipped': 'छूट गए',
  'clinic.queue.recall': 'फिर बुलाएँ',

  'display.nowServing': 'अभी चल रहा है',
  'display.next': 'अगले',

  'admin.title': 'बारी एडमिन',

  'common.loading': 'लोड हो रहा है…',
  'common.retry': 'फिर कोशिश करें',
  'common.offline': 'आप ऑफ़लाइन हैं। इंटरनेट आने पर बदलाव भेज दिए जाएँगे।',
  'common.notFound': 'यह पेज मौजूद नहीं है।',
  'common.goHome': 'होम पर जाएँ',
  'common.demoData': 'नमूना डेटा के साथ झलक',
};
