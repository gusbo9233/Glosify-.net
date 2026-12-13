import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Política de Privacidade</h1>
            <p>Última atualização em 13 de dezembro de 2026</p>
        </header>
        <p>A Vercel hospeda o site e encaminha as solicitações à API hospedada na Fly.io. Ambas processam seu endereço IP e os dados que você envia com cada solicitação, como informações de login e conteúdo de aprendizagem. O Microsoft Azure armazena os dados das contas, os registros de aprendizagem, os arquivos enviados e as cópias de segurança do serviço em produção.</p>
        <aside className="legal-language-notice">
            Esta tradução é fornecida para sua conveniência. Se ela diferir da versão em inglês, a versão em inglês prevalece.
            <DocumentLink href="/privacy/english">Leia a versão em inglês que prevalece</DocumentLink>.
        </aside>
        <p>A ElevenLabs processa o texto quando você escolhe suas vozes de leitura em voz alta. O áudio gerado fica em memória por até uma hora e não é salvo no armazenamento de arquivos do GlobeGlotter.</p>


        <h2>Quem controla seus dados</h2>
        <p><strong>{contact.controllerName}</strong> opera o GlobeGlotter e é o controlador dos dados pessoais descritos aqui. Entre em contato em <Contact contact={contact} text={text}/> para solicitações de privacidade ou exclusão.</p>

        <h2>Dados que o GlobeGlotter processa</h2>
        <ul>
            <li>Informações da conta, como endereço de e-mail, ID interno da conta, método de autenticação e identificadores de login externo do Google ou Microsoft.</li>
            <li>Preferências de idioma, quizzes, conteúdo de aprendizado, créditos, reservas, transações de uso e metadados de sessão necessários para fornecer e proteger o serviço.</li>
            <li>Mensagens de chat com o assistente, contexto de aprendizado selecionado, respostas geradas por IA, ações de ferramentas e alterações propostas necessárias para fornecer chats salvos. As solicitações do assistente são processadas pelo OpenAI.</li>
            <li>Para legendas ao vivo, áudio da guia que você escolher explicitamente, legendas traduzidas, idioma de destino, temporização e diagnósticos de conexão.</li>
            <li>Se você ativar separadamente o salvamento de transcrições, fala finalizada no idioma original, títulos das transcrições, carimbos de data e hora e o idioma de aprendizado selecionado.</li>
            <li>Metadados de segurança e operacionais, como endereço IP, horário da solicitação, status e diagnósticos de erro. Os logs do aplicativo são projetados para não conter áudio da guia nem texto das legendas.</li>
        </ul>
        <p>Os registros de análise operacional do assistente armazenam nomes de modelos e ferramentas, contagens de tokens, tempos, resultados e identificadores de correlação pseudônimos. Ele está configurado para não duplicar prompts completos, respostas, argumentos de ferramentas ou resultados de ferramentas no armazenamento de análises ou na telemetria.</p>

        <h2>Legendas ao vivo e processamento por provedores</h2>
        <p>O Chrome captura áudio somente depois que você pressiona <strong>Iniciar legendas</strong> para a guia ativa. No modo Enhanced, o áudio é transmitido pelo GlobeGlotter para o OpenAI para processamento e tradução de fala em tempo real. Se o salvamento de transcrições estiver ativado, o mesmo áudio também é transmitido para o ElevenLabs Scribe v2 para produzir a transcrição finalizada da fala original. No modo Scribe + Cloudflare, o áudio é transmitido pelo GlobeGlotter para a ElevenLabs para transcrição e as frases em evolução são enviadas ao Cloudflare Workers AI M2M100 para tradução. O áudio da guia não é gravado no armazenamento do GlobeGlotter.</p>
        <p>As legendas e frases reconhecidas são exibidas de forma transitória, a menos que você opte separadamente por salvar transcrições. A OpenAI processa áudio, frases reconhecidas e metadados de serviço relacionados para legendas Enhanced. A ElevenLabs processa esses dados quando o modo Scribe está ativo ou quando o salvamento de transcrições Enhanced está ativado. O registro padrão da API da ElevenLabs está ativado, então a ElevenLabs pode reter dados de solicitações e de logs de serviço conforme seus termos de serviço e política de retenção aplicáveis. O Google e a Microsoft processam informações de acordo com suas próprias políticas quando você escolhe seus serviços de login OAuth.</p>

        <h2>Finalidades e base legal</h2>
        <p>O GlobeGlotter usa esses dados para autenticar você, fornecer os recursos solicitados de aprendizado e legendas, manter seu conteúdo, administrar créditos e o orçamento do aplicativo, prevenir abuso, solucionar falhas e cumprir obrigações legais. O processamento é necessário para fornecer o serviço que você solicita e para interesses legítimos de segurança e confiabilidade; o armazenamento opcional de transcrições é baseado na sua escolha explícita.</p>

        <h2>Armazenamento, retenção e exclusão</h2>
        <p>O salvamento de transcrições vem desativado por padrão. Quando ativado, a fala original finalizada é armazenada na sua conta privada do GlobeGlotter até que você exclua a transcrição ou a conta. O conteúdo da conta e os registros de créditos são retidos enquanto a conta estiver ativa e pelo tempo razoavelmente necessário para segurança, contabilidade, tratamento de disputas ou obrigações legais. As cópias de backup na nuvem e dos logs operacionais expiram de acordo com os cronogramas de retenção configurados, em vez de desaparecerem imediatamente.</p>
        <p>Você pode excluir transcrições salvas na página Transcripts e usar as ferramentas de exclusão de gerenciamento da conta após entrar. Você também pode entrar em contato pelo endereço acima. Excluir conteúdo não revoga a cópia do próprio provedor OAuth; gerencie esse relacionamento com o Google ou a Microsoft também.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>O texto de origem, os idiomas e as preferências opcionais de dialeto, registro, tom ou redação são enviados pelo GlobeGlotter à OpenAI somente quando você escolhe Traduzir. A extensão guarda localmente o token de atualização, os idiomas e as preferências, mas não o histórico. Uma tradução só é mantida na sua conta se você escolher Salvar, até que você a exclua ou exclua a conta.</p>

        <h2>Dados da extensão Chrome</h2>
        <p>A extensão armazena as configurações locais mínimas e os dados de autenticação necessários para permanecer conectada, como escolhas de idioma, estado da sessão e tokens de acesso do GlobeGlotter. Ela usa active-tab, tab-capture, offscreen, scripting, storage, identity e acesso a glosify.se apenas para conectar a conta e exibir legendas traduzidas sobre a guia que o usuário inicia.</p>

        <h2>Uso limitado da Chrome Web Store</h2>
        <p>O uso e a transferência, pelo GlobeGlotter, de informações recebidas de APIs do Google seguirão a Política de Dados do Usuário da Chrome Web Store, incluindo os requisitos de Uso Limitado. O GlobeGlotter não vende dados de usuários da extensão, não os usa para publicidade personalizada e não os transfere para fins não relacionados a crédito ou empréstimo.</p>

        <h2>Alterações e dúvidas</h2>
        <p>Alterações materiais serão publicadas nesta página com uma nova data de vigência. Para dúvidas, acesso, correção, portabilidade, objeção ou solicitações de exclusão, entre em contato pelo <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/pt-BR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/pt-BR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Política de Privacidade"
export const privacyDescription = "Como o GlobeGlotter e a extensão Chrome GlobeGlotter Live Subtitles lidam com dados pessoais."

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Termos de Serviço</h1><p>Em vigor em 10 de agosto de 2026</p></header>
        <aside className="legal-language-notice">
            Esta tradução é fornecida para sua conveniência. Se ela diferir da versão em inglês, a versão em inglês prevalece.
            <DocumentLink href="/terms/english">Leia a versão em inglês que prevalece</DocumentLink>.
        </aside>

        <p>GlobeGlotter é um serviço beta de aprendizado de idiomas operado por <strong>{contact.controllerName}</strong>. Ao usá-lo, você concorda em usar o serviço de forma lícita, manter sua conta segura e enviar ou transmitir apenas material que você esteja autorizado a processar.</p>

        <p>O GlobeGlotter Translator processa texto somente quando você escolhe Traduzir. As preferências devem se limitar a dialeto, registro, tom ou redação. Salvar é uma ação separada; as traduções salvas permanecem privadas até você excluí-las ou excluir a conta.</p>

        <h2>Serviço beta e disponibilidade</h2>
        <p>Os recursos podem mudar, falhar ou ficar temporariamente indisponíveis. Os recursos pagos são encerrados quando o orçamento mensal de aplicativos do GlobeGlotter se esgota e são reabertos no próximo período mensal de Europe/Stockholm. Créditos são unidades de serviço, não têm valor em dinheiro e não garantem disponibilidade ininterrupta.</p>

        <h2>Créditos de teste</h2>
        <p>Uma conta elegível vinculada ao Google ou Microsoft pode receber um teste de {contact.trialGrantCredits} créditos. Registros apenas com senha e registros via API não recebem créditos de teste automáticos. Abuso, criação em massa de contas duplicadas, automação ou tentativas de burlar limites podem resultar em suspensão.</p>

        <h2>Seu conteúdo</h2>
        <p>Você mantém os direitos sobre o conteúdo que fornece. Você concede ao GlobeGlotter e aos seus processadores a permissão limitada necessária para hospedar, transmitir, analisar, traduzir e devolver esse conteúdo para os recursos que você solicitar. Não confie em traduções geradas ou material de aprendizado para decisões médicas, jurídicas, críticas de segurança ou outras decisões de alto risco.</p>

        <h2>Encerramento do uso</h2>
        <p>Você pode parar de usar o GlobeGlotter e excluir o conteúdo armazenado por meio dos controles disponíveis da conta e das transcrições. O GlobeGlotter pode restringir contas que ameacem o serviço, outros usuários ou a conformidade legal.</p>

        <h2>Contato</h2>
        <p>Suas dúvidas sobre estes termos podem ser enviadas para <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/pt-BR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/pt-BR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Termos de Serviço"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Suporte do GlobeGlotter</h1><p>Ajuda com o app web beta e a extensão do Chrome.</p></header>
        <p>Envie um e-mail para <Contact contact={contact} text={text} support/>. Inclua o horário aproximado, a versão do navegador e a mensagem de erro exibida. Não envie senhas, tokens de acesso, áudio das abas ou texto confidencial da transcrição.</p>
        <p>Para dúvidas sobre privacidade, exclusão de transcrição ou exclusão de conta, use o mesmo endereço e deixe claro qual é a solicitação. Usuários conectados devem usar primeiro os controles de exclusão integrados, quando estiverem disponíveis.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/pt-BR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/pt-BR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Suporte"
