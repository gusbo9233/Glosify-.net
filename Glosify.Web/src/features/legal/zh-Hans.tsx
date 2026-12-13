import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>隐私政策</h1>
            <p>最后更新于 2026 年 12 月 13 日</p>
        </header>
        <p>Vercel 托管网站，并将请求转发给运行在 Fly.io 上的 API。两家服务提供商都会处理你的 IP 地址和随请求发送的数据，例如登录信息和学习内容。正式服务的账户数据、学习记录、上传的文件和备份存储在 Microsoft Azure 中。</p>
        <aside className="legal-language-notice">
            本译文仅为方便阅读而提供。如与英文版本不一致，以英文版本为准。
            <DocumentLink href="/privacy/english">阅读具有约束力的英文版本</DocumentLink>。
        </aside>
        <p>当你选择 ElevenLabs 的朗读声音时，文本由 ElevenLabs 处理。生成的音频在内存中最多保留一小时，不会保存到 GlobeGlotter 的文件存储中。</p>


        <h2>谁控制您的数据</h2>
        <p><strong>{contact.controllerName}</strong> 运营 GlobeGlotter，并且是此处所述个人数据的控制方。有关隐私或删除请求，请联系 <Contact contact={contact} text={text}/>。</p>

        <h2>GlobeGlotter 处理的数据</h2>
        <ul>
            <li>账户信息，例如电子邮件地址、内部账户 ID、身份验证方式，以及 Google 或 Microsoft 外部登录标识符。</li>
            <li>语言偏好、测验、学习内容、积分、预订、使用交易，以及提供和保护服务所需的会话元数据。</li>
            <li>助手聊天消息、选定的学习上下文、AI 生成的回复、工具操作以及提供已保存聊天所需的拟议更改。助手请求由 OpenAI 处理。</li>
            <li>对于实时字幕，包括您明确选择的标签页音频、翻译后的字幕、目标语言、时间信息和连接诊断。</li>
            <li>如果您另外启用转录保存，则包括最终定稿的原始语言语音、转录标题、时间戳和所选学习语言。</li>
            <li>安全和运营元数据，例如 IP 地址、请求时间、状态和错误诊断。应用日志的设计不包含标签页音频或字幕文本。</li>
        </ul>
        <p>助手运营分析会记录模型和工具名称、令牌数量、耗时、结果以及匿名关联标识符。其配置为不会将完整提示、回复、工具参数或工具结果重复写入分析存储或遥测。</p>

        <h2>实时字幕和提供方处理</h2>
        <p>Chrome 仅在您为当前活动标签页按下 <strong>开始字幕</strong> 后才会捕获音频。在增强模式下，音频会通过 GlobeGlotter 实时流式传输到 OpenAI，以进行语音处理和翻译。如果启用了转录保存，同一音频还会流式传输到 ElevenLabs Scribe v2，以生成最终的源语言转录。在 Scribe + Cloudflare 模式下，音频会通过 GlobeGlotter 流式传输到 ElevenLabs 进行转写，并将不断变化的短语发送至 Cloudflare Workers AI M2M100 进行翻译。标签页音频不会写入 GlobeGlotter 存储。
        </p>
        <p>除非您另外选择启用转录保存，否则字幕和识别出的短语仅会短暂显示。OpenAI 会为增强字幕处理音频、识别出的短语以及相关服务元数据。ElevenLabs 在 Scribe 模式处于活动状态或启用增强转录保存时会处理这些数据。标准 ElevenLabs API 日志已启用，因此 ElevenLabs 可能依据其适用的服务条款和保留政策保留请求和服务日志数据。您选择其 OAuth 登录服务时，Google 和 Microsoft 会依据各自政策处理相关信息。</p>

        <h2>用途和法律依据</h2>
        <p>GlobeGlotter 使用这些数据来验证您的身份、提供您请求的学习和字幕功能、维护您的内容、管理积分和应用预算、防止滥用、排查故障并遵守法律义务。处理这些数据是为了提供您请求的服务，以及基于合法的安全和可靠性利益；可选的转录存储则基于您的明确选择。</p>

        <h2>存储、保留和删除</h2>
        <p>转录保存默认关闭。启用后，最终定稿的原始语音会存储在您的私有 GlobeGlotter 账户中，直到您删除该转录或账户。账户内容和积分记录会在账户处于活动状态期间以及为安全、记账、争议处理或法律义务所合理需要的时间内保留。云备份和运营日志副本会根据已配置的保留计划到期，而不会立即消失。</p>
        <p>您可以在登录后从 Transcripts 页面删除已保存的转录，并使用账户管理删除工具。您也可以联系上述地址。删除内容不会撤销 OAuth 提供方自身的副本；请同样在 Google 或 Microsoft 侧管理该关系。</p>

        <h2>GlobeGlotter Translator</h2>
        <p>只有在你选择“翻译”时，原文、语言以及可选的方言、语域、语气或措辞偏好才会通过 GlobeGlotter 发送至 OpenAI。扩展会在本地保存刷新令牌、所选语言和偏好，但不保存翻译历史。只有明确选择“保存”的翻译才会保留在账户中，直至你删除该翻译或账户。</p>

        <h2>Chrome 扩展数据</h2>
        <p>该扩展会存储保持连接所需的最少本地设置和身份验证材料，例如语言选择、会话状态和 GlobeGlotter bearer tokens。它仅使用 active-tab、tab-capture、offscreen、scripting、storage、identity 和 glosify.se 访问权限来连接账户，并将翻译字幕叠加到用户启动的标签页上。</p>

        <h2>Chrome Web Store 限制用途</h2>
        <p>GlobeGlotter 对从 Google APIs 收到的信息的使用和传输将遵守 Chrome Web Store 用户数据政策，包括限制用途要求。GlobeGlotter 不会出售扩展用户数据，不会将其用于个性化广告，也不会为无关的信贷或放贷目的而传输。</p>

        <h2>变更和问题</h2>
        <p>重大变更将连同新的生效日期发布在本页。如有问题、访问、更正、可携带性、反对或删除请求，请联系 <Contact contact={contact} text={text}/>。</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/zh-Hans/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/zh-Hans/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "隐私政策"
export const privacyDescription = "GlobeGlotter 和 GlobeGlotter Live Subtitles Chrome 扩展如何处理个人数据。"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>GlobeGlotter 支持</h1><p>获取 beta 网页应用和 Chrome 扩展的帮助。</p></header>
        <p>请发送邮件至 <Contact contact={contact} text={text} support/>。请包含大致时间、浏览器版本和显示的错误信息。请勿发送密码、访问令牌、标签页音频或敏感的转写文本。</p>
        <p>如涉及隐私、转写删除或账号删除，请使用同一地址并明确说明请求。已登录用户在可用时应先使用内置删除控件。</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/zh-Hans/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/zh-Hans/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "支持"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>服务条款</h1><p>生效日期：2026 年 8 月 10 日</p></header>
        <aside className="legal-language-notice">
            本译文仅为方便而提供。如果与英文版本有任何差异，以英文版本为准。
            <DocumentLink href="/terms/english">阅读适用的英文版本</DocumentLink>。
        </aside>

        <p>GlobeGlotter 是由 <strong>{contact.controllerName}</strong> 运营的 Beta 语言学习服务。使用本服务即表示您同意合法使用本服务，妥善保护您的账户安全，并仅上传或流式传输您有权处理的内容。</p>

        <p>GlobeGlotter Translator 仅在你选择“翻译”时处理文本。偏好必须限于方言、语域、语气或措辞。保存是单独操作；保存的翻译保持私密，直至你删除翻译或账户。</p>

        <h2>Beta 服务与可用性</h2>
        <p>功能可能会变更、失效或暂时不可用。当 GlobeGlotter 的月度应用预算耗尽时，付费功能将关闭，并在下一个欧洲/斯德哥尔摩月度周期重新开放。Credits 是服务单位，不具有现金价值，也不保证服务不中断可用。</p>

        <h2>试用积分</h2>
        <p>符合条件且关联 Google 或 Microsoft 的账户可能获得一次 {contact.trialGrantCredits} Credits 的试用。仅密码注册和 API 注册不会自动获得试用积分。滥用、重复账号刷量、自动化操作或试图规避限制，可能导致暂停服务。</p>

        <h2>您的内容</h2>
        <p>您保留您提供内容中的权利。您授予 GlobeGlotter 及其处理方为实现您所请求功能所必需的有限许可，以便托管、传输、分析、翻译并返回该内容。请勿将生成的翻译或学习材料用于医疗、法律、安全关键或其他高风险决策。</p>

        <h2>停止使用</h2>
        <p>您可以通过可用的账户和转录控制停止使用 GlobeGlotter，并删除已存储的内容。若某账户威胁到本服务、其他用户或法律合规，GlobeGlotter 可能会限制该账户。</p>

        <h2>联系</h2>
        <p>有关本条款的问题，请发送至 <Contact contact={contact} text={text}/>。</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/zh-Hans/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/zh-Hans/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "服务条款"
