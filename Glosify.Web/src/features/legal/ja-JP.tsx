import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>GlobeGlotter サポート</h1><p>ベータ版のWebアプリとChrome拡張機能に関するサポートです。</p></header>
        <p>メールで <Contact contact={contact} text={text} support/> までご連絡ください。おおよその時刻、ブラウザのバージョン、表示されたエラーメッセージを含めてください。パスワード、アクセストークン、タブの音声、機密性の高い文字起こしテキストは送信しないでください。</p>
        <p>プライバシー、文字起こしの削除、またはアカウント削除に関するお問い合わせは、同じ宛先に送り、依頼内容を明確に記載してください。サインイン済みのユーザーは、利用可能な場合はまずアプリ内の削除操作をご利用ください。</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/ja-JP/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/ja-JP/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "サポート"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>プライバシーポリシー</h1>
            <p>最終更新日 2026年12月13日</p>
        </header>
        <p>Vercel はウェブサイトをホストし、Fly.io 上の API にリクエストを転送します。両社は、IP アドレスと、ログイン情報や学習コンテンツなど、リクエストに含まれるデータを処理します。本番サービスのアカウント情報、学習記録、アップロードしたファイルおよびバックアップは Microsoft Azure に保存されます。</p>
        <aside className="legal-language-notice">
            この翻訳は便宜上提供されています。英語版と異なる場合は、英語版が優先されます。
            <DocumentLink href="/privacy/english">適用される英語版を読む</DocumentLink>。
        </aside>
        <p>ElevenLabs の読み上げ音声を選ぶと、テキストは ElevenLabs によって処理されます。生成された音声は最長1時間メモリに保持され、GlobeGlotter のファイルストレージには保存されません。</p>


        <h2>データを管理する者</h2>
        <p><strong>{contact.controllerName}</strong> は GlobeGlotter を運営し、ここで説明する個人データの管理者です。プライバシーに関するご質問や削除のご依頼は <Contact contact={contact} text={text}/> までご連絡ください。</p>

        <h2>GlobeGlotter が取り扱うデータ</h2>
        <ul>
            <li>メールアドレス、内部アカウント ID、認証方法、Google または Microsoft の外部ログイン識別子などのアカウント情報。</li>
            <li>言語設定、クイズ、学習コンテンツ、クレジット、予約、利用取引、およびサービスの提供と保護に必要なセッションメタデータ。</li>
            <li>アシスタントのチャットメッセージ、選択した学習コンテキスト、AI が生成した返信、ツールの操作、保存済みチャットを提供するために必要な提案変更。アシスタント要求は OpenAI によって処理されます。</li>
            <li>ライブ字幕については、明示的に選択したタブの音声、翻訳済みキャプション、対象言語、タイミング、接続診断。</li>
            <li>トランスクリプト保存を別途有効にした場合、確定した元言語の音声、トランスクリプトのタイトル、タイムスタンプ、および選択した学習言語。</li>
            <li>IP アドレス、リクエスト時刻、ステータス、エラー診断などのセキュリティおよび運用メタデータ。アプリケーションログには、タブ音声やキャプションテキストは含まれないよう設計されています。</li>
        </ul>
        <p>アシスタントの運用分析では、モデル名とツール名、トークン数、処理時間、結果、および疑似匿名の相関識別子を記録します。完全なプロンプト、応答、ツール引数、またはツール結果を分析ストレージやテレメトリに複製しないよう構成されています。</p>

        <h2>ライブ字幕とプロバイダーによる処理</h2>
        <p>Chrome は、アクティブなタブに対して <strong>字幕を開始</strong> を押した後にのみ音声を取得します。Enhanced モードでは、その音声はリアルタイム音声処理と翻訳のために GlobeGlotter から OpenAI にストリーミングされます。トランスクリプト保存が有効な場合は、同じ音声が確定したソーストランスクリプトを作成するために ElevenLabs Scribe v2 にもストリーミングされます。Scribe + Cloudflare モードでは、音声は GlobeGlotter から ElevenLabs にストリーミングされて文字起こしされ、変化するフレーズは翻訳のため Cloudflare Workers AI M2M100 に送信されます。タブ音声は GlobeGlotter のストレージには書き込まれません。</p>
        <p>トランスクリプト保存を別途有効にしない限り、キャプションと認識されたフレーズは一時的に表示されます。OpenAI は Enhanced 字幕のために音声、認識されたフレーズ、および関連するサービスメタデータを処理します。Scribe モードが有効な場合、または Enhanced トランスクリプト保存が有効な場合、ElevenLabs がそのデータを処理します。標準の ElevenLabs API ロギングは有効であるため、ElevenLabs は適用されるサービス規約および保持ポリシーに基づき、リクエストデータおよびサービスログデータを保持する場合があります。Google および Microsoft は、お客様がそれぞれの OAuth サインインサービスを選択した場合、自社のポリシーに基づいて情報を処理します。</p>

        <h2>目的と法的根拠</h2>
        <p>GlobeGlotter は、このデータを、お客様の認証、要求された学習および字幕機能の提供、コンテンツの管理、クレジットおよびアプリケーション予算の管理、不正利用の防止、障害のトラブルシューティング、ならびに法的義務の遵守のために使用します。処理は、お客様が要求するサービスを提供するため、およびセキュリティと信頼性に関する正当な利益のために必要です。任意のトランスクリプト保存は、お客様の明示的な選択に基づきます。</p>

        <h2>保存、保持、および削除</h2>
        <p>トランスクリプト保存は既定でオフです。有効にした場合、確定した元の音声は、お客様がトランスクリプトまたはアカウントを削除するまで、非公開の GlobeGlotter アカウントに保存されます。アカウントのコンテンツとクレジット記録は、アカウントが有効である限り、またセキュリティ、会計、紛争対応、または法的義務のために合理的に必要な期間保持されます。クラウドバックアップおよび運用ログのコピーは、設定された保持スケジュールに従って期限切れとなり、直ちに消えるわけではありません。</p>
        <p>保存済みトランスクリプトは Transcripts ページから削除でき、サインイン後にアカウント管理の削除ツールを使用できます。上記の住所に連絡することもできます。コンテンツを削除しても、OAuth プロバイダー側のコピーは取り消されません。Google または Microsoft 側でその関係も管理してください。</p>

        <h2>GlobeGlotter Translator</h2>
        <p>原文、言語、方言・文体・トーン・言い回しの任意設定は、「翻訳」を選んだ場合にのみ GlobeGlotter 経由で OpenAI に送信されます。拡張機能は更新トークン、選択言語、設定をローカルに保存しますが、翻訳履歴は保存しません。「保存」を選んだ翻訳だけがアカウントに保持され、翻訳またはアカウントを削除するまで保存されます。</p>

        <h2>Chrome 拡張機能のデータ</h2>
        <p>拡張機能は、接続を維持するために必要な最小限のローカル設定と認証情報を保存します。たとえば、言語選択、セッション状態、GlobeGlotter のベアラートークンです。アカウントに接続し、ユーザーが開始したタブの上に翻訳字幕を表示するためにのみ、active-tab、tab-capture、offscreen、scripting、storage、identity、および glosify.se へのアクセスを使用します。</p>

        <h2>Chrome Web Store の Limited Use</h2>
        <p>GlobeGlotter が Google API から受け取る情報の使用および転送は、Limited Use 要件を含む Chrome Web Store User Data Policy に従います。GlobeGlotter は拡張機能のユーザーデータを販売せず、個人向け広告に使用せず、無関係な信用供与や貸付目的で転送しません。</p>

        <h2>変更とご質問</h2>
        <p>重要な変更は、このページに新しい発効日とともに公開されます。ご質問、アクセス、訂正、ポータビリティ、異議、または削除のご依頼は、<Contact contact={contact} text={text}/> までご連絡ください。</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/ja-JP/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/ja-JP/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "プライバシーポリシー"
export const privacyDescription = "GlobeGlotter と GlobeGlotter Live Subtitles Chrome 拡張機能における個人データの取り扱いについて説明します。"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>利用規約</h1><p>2026年8月10日発効</p></header>
        <aside className="legal-language-notice">
            この翻訳は便宜上提供されています。英語版と異なる場合は、英語版が優先されます。
            <DocumentLink href="/terms/english">準拠する英語版を読む</DocumentLink>。
        </aside>

        <p>GlobeGlotter は、<strong>{contact.controllerName}</strong> が運営するベータ版の言語学習サービスです。本サービスを利用することで、お客様は、本サービスを合法的に利用し、アカウントを安全に保ち、処理する権限のある素材のみをアップロードまたはストリーミングすることに同意するものとします。</p>

        <p>GlobeGlotter Translator は「翻訳」を選んだ場合にのみテキストを処理します。設定は方言、文体、トーン、言い回しに限られます。保存は別の操作であり、保存した翻訳は、翻訳またはアカウントを削除するまで非公開で保持されます。</p>

        <h2>ベータ版サービスと提供状況</h2>
        <p>機能は変更されたり、正常に動作しなかったり、一時的に利用できなくなったりする場合があります。有料機能は、GlobeGlotter の月間アプリケーション予算が使い切られると停止し、次の Europe/Stockholm の月次期間に再開します。クレジットはサービス単位であり、現金価値はなく、継続的な利用を保証するものではありません。</p>

        <h2>試用クレジット</h2>
        <p>Google または Microsoft にリンクされた対象アカウントには、{contact.trialGrantCredits} クレジットの試用が 1 回付与される場合があります。パスワードのみの登録および API 登録には、自動の試用クレジットは付与されません。乱用、重複アカウントの量産、自動化、または制限を回避しようとする試みは、停止の対象となる場合があります。</p>

        <h2>お客様のコンテンツ</h2>
        <p>お客様が提供するコンテンツに関する権利は、お客様に留保されます。お客様は、GlobeGlotter およびその処理者に対し、お客様が要求した機能のために、そのコンテンツをホスト、送信、分析、翻訳し、返送するために必要な限定的な権限を付与します。生成された翻訳や学習教材は、医療、法律、安全に関わる重要な判断、その他の重大な判断に使用しないでください。</p>

        <h2>利用の終了</h2>
        <p>お客様は、利用可能なアカウントおよびトランスクリプトの管理機能を通じて、GlobeGlotter の利用を停止し、保存されたコンテンツを削除できます。GlobeGlotter は、本サービス、他の利用者、または法令遵守に対する脅威となるアカウントを制限する場合があります。</p>

        <h2>お問い合わせ</h2>
        <p>本規約に関するご質問は <Contact contact={contact} text={text}/> までお送りください。</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/ja-JP/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/ja-JP/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "利用規約"
