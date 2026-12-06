/** English: the source of truth for keys. Use {name} placeholders for values. */
export const en = {
  'app.name': 'Baari',
  'app.tagline': 'Watch your turn from home',

  'language.choose': 'Choose your language',
  'language.en': 'English',
  'language.hi': 'हिन्दी',

  'auth.phone.title': 'Enter your mobile number',
  'auth.phone.hint': 'We will send you a 6-digit OTP',
  'auth.phone.invalid': 'Please enter a valid 10-digit mobile number',
  'auth.phone.continue': 'Send OTP',
  'auth.consent':
    'By continuing you agree to the Terms and Privacy Policy. We only use your number to manage your clinic queue and notify you.',

  'mode.patient': 'Patient',
  'mode.clinic': 'Clinic',
  'mode.switchToClinic': 'Switch to clinic',
  'mode.switchToPatient': 'Switch to patient',

  'patient.home.title': 'My tokens',
  'patient.home.empty': 'No active tokens. Scan the QR code at your clinic to join the queue.',
  'patient.home.scan': 'Scan clinic QR',

  'token.nowServing': 'Now serving',
  'token.yours': 'Your token',
  'token.ahead': 'People ahead',
  'token.aheadCount': '{count} people ahead',
  'token.yourTurn': "It's your turn! Please go in.",
  'token.estimate': 'About {min}–{max} min',
  'token.estimateSoon': 'Very soon',
  'token.arrived': "I've arrived",
  'token.arrivedDone': 'Arrived ✓',
  'token.cancel': 'Cancel token',
  'token.notifyAt': 'Notify me at',
  'token.paused': 'Doctor on break',
  'token.lastUpdated': 'Updated {time}',
  'token.trackTitle': 'Live token status',

  'clinic.queue.next': 'NEXT',
  'clinic.queue.calls': 'Calls #{token}',
  'clinic.queue.nobody': 'Nobody waiting',
  'clinic.queue.waiting': 'Waiting',
  'clinic.queue.now': 'Now',
  'clinic.queue.walkin': '+ Walk-in',
  'clinic.queue.undo': 'Undo',
  'clinic.queue.pause': 'Pause',
  'clinic.queue.resume': 'Resume',
  'clinic.queue.atHome': 'at home',
  'clinic.queue.arrived': 'arrived',
  'clinic.queue.skipped': 'Skipped',
  'clinic.queue.recall': 'Recall',

  'display.nowServing': 'Now serving',
  'display.next': 'Next',

  'admin.title': 'Baari admin',

  'common.loading': 'Loading…',
  'common.retry': 'Retry',
  'common.offline': 'You are offline. Changes will be sent when you reconnect.',
  'common.notFound': 'This page does not exist.',
  'common.goHome': 'Go to home',
  'common.demoData': 'Preview with sample data',
} as const;

export type MessageKey = keyof typeof en;
export type Messages = Record<MessageKey, string>;
