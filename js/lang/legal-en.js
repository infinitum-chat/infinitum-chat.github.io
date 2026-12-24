/* Engelse vertaling van de voorwaarden, het privacybeleid en de huisregels: per regel, in dezelfde volgorde als de Nederlandse standaardtekst in js/legal.js.
   De Nederlandse tekst geldt. Is een regel in Admin -> Voorwaarden aangepast, dan staat die regel hier niet in en blijft hij Nederlands tot hij opnieuw vertaald is. */
export const LEGAL_NOTE = 'This English translation is provided for convenience. If it differs from the Dutch text, the Dutch text applies.';
export const LEGAL_EN = {
terms: `Infinitum Terms of Service
Last updated: 6-11-2026
Article 1: Definitions
In these terms of service, the following words are used with the meaning below, unless the context clearly indicates otherwise:
Infinitum: The website, the platform, the applications and the related services offered under the name Infinitum.
User: Any natural person or legal entity that visits the website, registers or uses Infinitum's services.
Services: All features, content and services made available through the Infinitum platform.
Article 2: Applicability
These terms of service apply to every visit to and every use of the website, applications and services of Infinitum.
By using Infinitum you agree to these terms of service. If you do not agree to these terms, you must stop using the platform immediately.
Infinitum reserves the right to change these terms at any time. The most recent version can always be consulted on the platform. The publication date is always at the top of the page.
Article 3: Account and Registration
Certain features of Infinitum require an account. You are responsible for keeping your login details secret and for everything that happens with your account.
To create an account you must be at least 16 years old, or have the explicit permission of a parent or legal guardian.
You can change your email address and password at any time in Settings. In Settings you can also see which devices you are logged in on, and log devices out.
You can delete your account yourself at any time in Settings. Deletion is final and cannot be undone.
Infinitum has the right to refuse, suspend or delete accounts in case of abuse, violation of the rules or the provision of incorrect information.
Article 4: Use of the Service
It is strictly forbidden to use Infinitum for illegal purposes, for spreading harmful software (such as malware or viruses), or for activities that may disrupt the proper functioning of the platform.
It is not permitted to bypass or break Infinitum's security measures, or to gain unauthorized access to systems and accounts.
Users must comply with applicable laws and regulations and with Infinitum's Community rules, and may not violate the rights of third parties.
Article 5: User Content
You remain the owner of the messages and files you post on Infinitum. You do give Infinitum permission to display them to the people you intend them for, and to store them for as long as necessary to provide the service.
You are responsible for what you post. Infinitum may remove content that violates these terms or the Community rules.
Article 6: Intellectual Property
All intellectual property rights relating to Infinitum, including the software, design, texts, logos, graphic elements and source code, belong exclusively to Infinitum and its licensors.
It is not permitted to copy, distribute, publish or use Infinitum material for commercial purposes without prior written permission.
Article 7: Liability
Infinitum is provided on an "as is" basis. We give no guarantees regarding the continuous availability, error-free operation or reliability of the services.
Infinitum is not liable for indirect damage, lost profits, business interruption or loss of data resulting from the use of the platform, to the extent permitted by law.`,
privacy: `Infinitum Privacy Policy
Last updated: 6-11-2026
At Infinitum we respect the privacy of all users of our website. We make sure that the personal information you share with us is treated confidentially.
1. Which data do we collect?
Account data: Data you enter when creating an account, such as your username and email address (or your Google account if you log in with it).
Profile data: What you add yourself, such as your profile picture, banner, bio, status and links.
Content: Your messages, reactions, friendships, servers and your settings.
Device data: A list of devices you are logged in on (name of browser and operating system, time of last use), and a push token if you turn on push notifications.
Usage data: Technical data about your visit to our website and applications, such as IP addresses, browser type and interactions with the platform.
2. Purpose of the data processing
We use the data we collect exclusively for the following purposes:
Offering, maintaining and securing the platform.
Managing accounts and providing user support.
Sending notifications that you have turned on yourself.
Analyzing and improving our services (only if you have accepted analytics cookies).
3. Cookies and local storage
Infinitum uses functional storage in your browser to keep you logged in and to remember your theme and choices. No consent is required for this.
We only place analytics cookies (Google Analytics through Firebase) if you accept them in the cookie window. Your choice is stored on your device.
4. Who do we share data with?
Infinitum runs on services of Google (Firebase: login, database, hosting, notifications and analytics) and Cloudflare (images and push server). These parties process data on our behalf. We do not sell your data.
5. Security and Retention Period
Infinitum applies appropriate technical and organizational security measures to protect personal data against loss, misuse or unauthorized access.
We do not keep personal data any longer than strictly necessary for the purposes for which it was collected, unless a statutory retention period requires otherwise.
If you delete your account, your account data, profile, settings, devices, friendships and messages are deleted. Servers you created are also deleted. For up to 7 days after that, we keep your user ID, the time and an encrypted, unreadable form of your email address. That lets us tell you at login that your account has been deleted. After that, we delete this automatically too.
6. Your Rights
You have the right to view, correct or delete your personal data. You can change your email address, password and username yourself, and you can delete your account yourself in Settings. For a copy of your data or other questions, you can contact the administrators on the platform.
If you do not agree with how we handle your data, you can file a complaint with the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).`,
rules: `Infinitum Community Rules
To keep Infinitum a safe, pleasant and respectful place for everyone, the following rules of conduct apply:
Mutual respect: Treat other users with respect. Insults, bullying, harassment, threats and discrimination are strictly forbidden.
No spam or inappropriate content: Posting spam, unsolicited advertising, phishing links or misleading information is not allowed.
Safety and privacy: Do not share sensitive personal data (such as passwords, addresses or phone numbers) of yourself or others in public places on the platform.
No illegal content: Uploading, sharing or spreading illegal, harmful or inappropriate content is forbidden.
Enforcement: Violating these community rules can result in an official warning, a temporary suspension or the permanent blocking of your account.`
};
const L = (t) => String(t || '').replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);
/* tekst = wat er nu geldt (uit de database of de standaardtekst); basis = de Nederlandse standaardtekst van dit document */
export function legalEn(id, tekst, basis) {
  const nl = L(basis), en = L(LEGAL_EN[id]), map = new Map(nl.map((l, i) => [l, en[i]]));
  const out = L(tekst).map(l => map.get(l) || l.replace(/^Laatst bijgewerkt:/i, 'Last updated:'));
  return out.join('\n');
}
