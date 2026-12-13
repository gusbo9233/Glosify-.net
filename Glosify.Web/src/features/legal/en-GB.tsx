import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Privacy Policy</h1>
            <p>Last updated 13 December 2026</p>
        </header>

        <p>This policy applies to the GlobeGlotter web application, its APIs, and the GlobeGlotter Translator and Live Subtitles Chrome extensions.</p>

        <h2>Controller and contact</h2>
        <p><strong>{contact.controllerName}</strong> operates GlobeGlotter and is the controller for the personal data described here. Contact <Contact contact={contact} text={text}/> for privacy questions or to exercise your rights.</p>

        <h2>Personal data GlobeGlotter handles</h2>
        <ul>
            <li><strong>Account and authentication data:</strong> email address, internal account ID, password hash, authentication method, security data, and identifiers received when you choose Google or Microsoft sign-in.</li>
            <li><strong>Learning data:</strong> language and display preferences, quizzes, words, sentences, attempts, Anki-style study records, uploaded books and extracted page text, saved translations, and other content you create.</li>
            <li><strong>Assistant data:</strong> chat messages, selected quiz, book, page, or transcript context, AI-generated replies, feedback, tool actions, and proposed or applied changes.</li>
            <li><strong>Live subtitle data:</strong> tab audio you explicitly submit, recognized or translated text, language choices, timestamps, session state, and connection diagnostics. GlobeGlotter does not write live tab audio to its own persistent storage.</li>
            <li><strong>Saved transcripts:</strong> when you separately enable transcript saving, finalized original-language speech, titles, timestamps, and the selected learning language. Transcript saving is off by default.</li>
            <li><strong>Translator data:</strong> source text, translated text, selected or detected languages, optional dialect, register, tone, or wording preferences, and timestamps. Results are stored in GlobeGlotter only when you explicitly choose Save.</li>
            <li><strong>Credits and payments:</strong> credit balance, reservations and usage transactions. If payments are enabled, GlobeGlotter stores the selected package, amount, currency, purchase status, and Stripe checkout, payment, refund, or dispute identifiers. Stripe, not GlobeGlotter, receives your card details.</li>
            <li><strong>Technical and security data:</strong> IP address, request time and route, response status, device or browser information made available by the request, rate-limit events, traces, and error diagnostics.</li>
        </ul>

        <h2>Assistant content and operational analytics</h2>
        <p>GlobeGlotter stores saved assistant chats so you can return to them. Content capture is also currently enabled for assistant operations. This means an analytics record may contain the complete effective model request—including system instructions, replayed chat history, selected learning context, and tool schemas—as well as the model response, tool arguments, and tool results. Known secrets are redacted before storage, but these records can still contain your prompts and learning content.</p>
        <p>When enabled, Azure Monitor records operational information such as model and tool names, token counts, timings, outcomes, and pseudonymous correlation identifiers. It is designed not to copy complete prompts, responses, tool arguments, tool results, tab audio, or caption text into that telemetry.</p>

        <h2>How and why the data is used</h2>
        <ul>
            <li><strong>To provide the service and perform the agreement:</strong> create and secure your account; save and synchronize your learning content; run quizzes, books, Anki, assistant, translation, subtitle, credit, and payment features; and respond to support requests.</li>
            <li><strong>For legitimate interests:</strong> prevent fraud and abuse, enforce limits, protect users and infrastructure, diagnose failures, measure reliability and costs, and improve the service. GlobeGlotter balances these interests against your rights and limits content access to what is reasonably needed.</li>
            <li><strong>To comply with law:</strong> keep payment, accounting, security, dispute, and compliance records where legally required.</li>
            <li><strong>Based on your choice:</strong> use an external sign-in provider, capture a chosen tab for live subtitles, save a transcript, upload content, or share content with others.</li>
        </ul>

        <h2>AI, speech, and translation providers</h2>
        <p>Assistant requests, AI-assisted learning content, text submitted to the Translator with its optional preferences, and Enhanced live-subtitle audio are processed directly by OpenAI. Translator text is sent only when you choose Translate. ElevenLabs processes text when you choose its read-aloud voices. Generated audio is cached in memory for at most one hour and is not saved to GlobeGlotter file storage. It also processes tab audio when Scribe mode is selected or when a source transcript is requested in Enhanced mode. Standard ElevenLabs API logging is enabled, so ElevenLabs may retain service-log data under its own applicable terms and retention policy. Evolving Scribe phrases are sent through a protected Cloudflare Worker to M2M100 for translation.</p>
        <p>Chrome captures audio only after you start subtitles for the active tab. Captions are transient unless you opt in to saving the source transcript. Google or Microsoft processes authentication data under its own policy when you choose that provider.</p>

        <h2>Service providers, disclosures, and transfers</h2>
        <p>Vercel hosts the website and forwards requests to the API on Fly.io. Both providers process your IP address and the data you send with a request, such as sign-in information and learning content. Microsoft Azure stores account data, learning records, uploaded files and backups for the production service.</p>
        <p>Depending on the features you use, Google or Microsoft handles sign-in, OpenAI processes AI requests and Enhanced subtitles, ElevenLabs provides speech and Scribe features, Cloudflare translates Scribe captions and Stripe processes payments. These providers process data on behalf of GlobeGlotter or act as independent controllers for their parts of the service.</p>
        <p>Some providers may process data outside Sweden or the EU/EEA. Where GlobeGlotter is responsible for such a transfer, it relies on an applicable lawful transfer mechanism and contractual safeguards. Contact GlobeGlotter for more information. Data may also be disclosed where required by law, to protect legal rights or service security, or as part of a lawful reorganization. GlobeGlotter does not sell personal data or use it for personalized advertising.</p>

        <h2>Cookies, local storage, and external resources</h2>
        <p>The web application uses essential authentication, security, antiforgery, and language-preference cookies. The extensions store only the local settings, short-lived state, and GlobeGlotter authentication material needed for their disclosed functions. Translator settings include source and target languages and optional preferences; translation history is not stored in Chrome. GlobeGlotter does not use advertising cookies. The website serves its own fonts.</p>

        <h2>Retention and deletion</h2>
        <ul>
            <li>Account and learning content is generally kept while the account is active or until you delete the relevant item. Saved translations are retained until you explicitly delete them, or the account is deleted. You can delete supported items such as books, chats, saved translations, and saved transcripts through their in-app controls.</li>
            <li>To request deletion of the account and remaining account content, contact <Contact contact={contact} text={text}/>. GlobeGlotter may keep limited records when required for accounting, fraud prevention, dispute handling, or another legal obligation.</li>
            <li>Assistant content-capture records follow the associated assistant chat and account deletion lifecycle. Deleting a chat also queues deletion of its pseudonymous Azure Monitor correlation records where configured.</li>
            <li>Azure Monitor&apos;s operational workspace retention target is 30 days. Database backups, provider logs, and deletion queues expire under their configured schedules and may not disappear immediately from recovery copies.</li>
            <li>Stripe and external sign-in providers keep their own records under their policies. Deleting GlobeGlotter data does not delete an independent copy held by those providers.</li>
        </ul>

        <h2>Your rights</h2>
        <p>Subject to applicable law, you may request access, correction, deletion, restriction, or portability of your personal data, and you may object to processing based on legitimate interests. Where processing relies on consent, you may withdraw it without affecting earlier processing. GlobeGlotter may need to verify your identity before completing a request.</p>
        <p>You may complain to the <a href="https://www.imy.se/en/individuals/forms-and-e-services/file-a-gdpr-complaint/">Swedish Authority for Privacy Protection (IMY)</a> or another competent supervisory authority.</p>

        <h2>Chrome Web Store Limited Use</h2>
        <p>GlobeGlotter&apos;s use and transfer of user data from its Chrome extensions adheres to the Chrome Web Store User Data Policy, including the Limited Use requirements. Extension data is used only to provide and protect the disclosed translator, subtitle, and account-connection features, not for advertising or sale to data brokers. Human access is limited to the policy&apos;s permitted cases, such as your explicit consent for specific data, necessary security investigations, or legal obligations.</p>

        <h2>Changes</h2>
        <p>Material changes will be published here with a new effective date and, when appropriate, communicated in the service. Questions can be sent to <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label="Legal pages">
            <DocumentLink href="/terms/english">Terms of Service</DocumentLink>
            <DocumentLink href="/support/english">Support</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Privacy Policy"
export const privacyDescription = "How GlobeGlotter and its Translator and Live Subtitles Chrome extensions collect, use, share, and retain personal data."

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Terms of Service</h1>
            <p>Effective 27 August 2026</p>
        </header>

        <p>These terms apply to the GlobeGlotter web application, APIs, and GlobeGlotter Translator and Live Subtitles Chrome extensions. GlobeGlotter is operated by <strong>{contact.controllerName}</strong>. By creating an account or using the service, you agree to these terms. Mandatory consumer rights under the law that applies to you remain unaffected.</p>

        <h2>Accounts and eligibility</h2>
        <p>You must provide accurate account information, keep your credentials secure, and promptly report suspected unauthorized access. If you are not legally able to enter this agreement yourself, a parent or guardian must approve your use. You are responsible for activity performed through your account unless applicable law provides otherwise.</p>

        <h2>The beta service</h2>
        <p>GlobeGlotter is a developing language-learning service. Features, providers, models, prices, and credit rates may change, and a feature may be interrupted or temporarily unavailable. Paid AI features may close when GlobeGlotter&apos;s configured monthly application budget is exhausted and reopen in the next Europe/Stockholm monthly period. GlobeGlotter will not retroactively change the number of credits already purchased.</p>

        <h2>Credits, trials, and payments</h2>
        <p>Credits are prepaid service units used for eligible AI, speech, translation, and subtitle operations. They are not money, cannot be transferred between accounts, and have no cash value except where a refund or other remedy is required by law. The price, currency, credit quantity, and any applicable taxes are shown before Stripe checkout. Stripe processes the payment; GlobeGlotter does not receive card details.</p>
        <p>An eligible account linked to Google or Microsoft may receive one {contact.trialGrantCredits}-credit trial. Password-only and API registrations do not receive automatic trial credits. Trial credits are promotional, non-transferable, and not refundable. Abuse, duplicate-account farming, automation, or attempts to evade limits may result in removal of trial credits or account restriction.</p>

        <h2>When credits are consumed</h2>
        <p>GlobeGlotter reserves enough credits before starting a metered operation and reconciles that reservation against the provider&apos;s reported token, audio, or duration usage. If the provider reports no billable usage, GlobeGlotter normally releases the reservation. Once the provider reports token or audio usage, the corresponding credits are consumed and are not ordinarily restored merely because an AI response is inaccurate, incomplete, blocked, interrupted, fails validation, or is otherwise not useful to you. The upstream computing service has still been supplied and charged.</p>
        <p>This credit rule does not limit mandatory consumer rights or remedies for a defective digital service, an incorrect charge, or a failure caused by GlobeGlotter. If you believe credits were deducted incorrectly, contact <Contact contact={contact} text={text}/> with the approximate time and feature used so the transaction can be reviewed.</p>

        <h2>Withdrawal and refunds for purchased credits</h2>
        <p>If you are an EU/EEA consumer, you will generally have a 14-day statutory right of withdrawal for a distance purchase, subject to the rules and exceptions for digital services. By choosing to spend purchased credits during that period, you request that performance begin immediately. To the extent permitted by law, any refund may exclude the proportion already supplied, including credits consumed for provider-reported usage. Unused purchased credits will be refunded where required by applicable law.</p>
        <p>Refunds, chargebacks, or payment disputes may revoke the corresponding purchased credits. If those credits have already been spent, GlobeGlotter may deduct the adjustment from the account balance and restrict further paid usage until the balance is resolved. Nothing in these terms excludes a refund, repair, repeat performance, price reduction, or other remedy that cannot lawfully be excluded.</p>

        <h2>AI-generated output</h2>
        <p>AI-generated replies, translations, transcripts, pronunciations, quiz material, images, and tool proposals are probabilistic and may be wrong, incomplete, biased, offensive, or unsuitable. You must review output before relying on it or applying a proposed change. GlobeGlotter does not provide medical, legal, financial, professional, or safety advice, and you must not rely on its output for high-stakes decisions.</p>
        <p>To the extent permitted by law, GlobeGlotter does not guarantee that AI output will be accurate, unique, available, or fit for a particular purpose. This does not limit liability or remedies that cannot be excluded under applicable law.</p>
        <p>The Translator processes text only after you choose Translate. Style preferences must concern dialect, register, tone, or wording. Saving is a separate action; saved translations remain in your private account until you delete them or the account.</p>

        <h2>Your content</h2>
        <p>You retain any rights you hold in content you provide. You grant GlobeGlotter and its service providers a limited, non-exclusive permission to host, copy, transmit, analyze, translate, transform, and display that content only as needed to operate, secure, support, and improve the features you request. You are responsible for having the rights and permissions needed to upload, stream, process, publish, or share content, including tab audio.</p>
        <p>Content you deliberately publish can be seen by other users through the indicated sharing feature. Do not submit highly sensitive information unless it is genuinely necessary for the feature and you accept the processing described in the Privacy Policy.</p>

        <h2>Acceptable use</h2>
        <p>Do not use GlobeGlotter to break the law; infringe intellectual-property or privacy rights; process audio without required permission; harm, harass, exploit, or impersonate others; distribute malware; bypass security, credit, budget, or rate limits; scrape or overload the service; or use generated content deceptively. GlobeGlotter may remove content or suspend access where reasonably necessary to protect users, providers, the service, or legal compliance.</p>

        <h2>Availability and liability</h2>
        <p>GlobeGlotter will use reasonable care in providing the service but does not promise uninterrupted availability. You should keep independent copies of important learning content. To the extent permitted by law, GlobeGlotter is not responsible for indirect or unforeseeable loss, loss caused by your misuse or unauthorized content, or decisions made in reliance on AI output.</p>
        <p>Nothing in these terms excludes or limits liability for intent or gross negligence, death or personal injury caused by negligence, fraud, mandatory data-protection obligations, or any other liability or consumer remedy that cannot legally be excluded.</p>

        <h2>Ending use</h2>
        <p>You may stop using GlobeGlotter at any time, delete supported content through its in-app controls, and request account deletion through <Contact contact={contact} text={text}/>. GlobeGlotter may suspend or close an account for a material or repeated breach, a security risk, non-payment, or a legal requirement. Where reasonable, GlobeGlotter will give notice and an opportunity to correct the issue.</p>

        <h2>Changes to these terms</h2>
        <p>GlobeGlotter may update these terms for legal, security, provider, or service changes. Material changes will be posted with a new effective date and, where appropriate, communicated before they take effect. Changes do not remove rights already accrued or retroactively alter a completed purchase.</p>

        <h2>Law, disputes, and contact</h2>
        <p>These terms are governed by Swedish law, without depriving a consumer of mandatory protection in the country where they live. Disputes may be brought before a court that has jurisdiction under applicable law. Swedish consumers may also contact the <a href="https://www.arn.se/om-arn/Languages/english-what-is-arn/">National Board for Consumer Disputes (ARN)</a>.</p>
        <p>Questions, billing concerns, withdrawal notices, and complaints can be sent to <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label="Legal pages">
            <DocumentLink href="/privacy/english">Privacy Policy</DocumentLink>
            <DocumentLink href="/support/english">Support</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Terms of Service"
export const termsDescription = "The terms for GlobeGlotter accounts, AI features, credits, payments, and user content."

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>GlobeGlotter Support</h1><p>Help with the beta web app and Chrome extension.</p></header>
        <p>Email <Contact contact={contact} text={text} support/>. Include the approximate time, browser version, and the error message shown. Do not send passwords, access tokens, tab audio, or sensitive transcript text.</p>
        <p>For privacy, transcript deletion, or account deletion questions, use the same address and clearly state the request. Signed-in users should use built-in deletion controls first when available.</p>
        <nav className="legal-links" aria-label="Legal pages"><DocumentLink href="/privacy/english">Privacy Policy</DocumentLink><DocumentLink href="/terms/english">Terms of Service</DocumentLink></nav>
    </article>
    )
}
export const supportTitle = "Support"
