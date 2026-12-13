import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Assistance GlobeGlotter</h1><p>Aide pour l&apos;application web bêta et l&apos;extension Chrome.</p></header>
        <p>Envoyez un e-mail à <Contact contact={contact} text={text} support/>. Indiquez l&apos;heure approximative, la version du navigateur et le message d&apos;erreur affiché. N&apos;envoyez pas de mots de passe, de jetons d&apos;accès, d&apos;audio d&apos;onglets ni de texte sensible de transcription.</p>
        <p>Pour les questions de confidentialité, de suppression de transcription ou de suppression de compte, utilisez la même adresse et indiquez clairement votre demande. Les utilisateurs connectés doivent d&apos;abord utiliser les contrôles de suppression intégrés lorsqu&apos;ils sont disponibles.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/fr-FR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/fr-FR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Assistance"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Conditions d’utilisation</h1><p>En vigueur le 10 août 2026</p></header>
        <aside className="legal-language-notice">
            Cette traduction est fournie à titre de commodité. Si elle diffère de la version anglaise, la version anglaise prévaut.
            <DocumentLink href="/terms/english">Lire la version anglaise faisant foi</DocumentLink>.
        </aside>

        <p>GlobeGlotter est un service d’apprentissage des langues en version bêta exploité par <strong>{contact.controllerName}</strong>. En l’utilisant, vous acceptez d’utiliser le service de manière licite, de garder votre compte sécurisé et de téléverser ou diffuser uniquement du contenu que vous êtes autorisé à traiter.</p>

        <p>GlobeGlotter Translator ne traite le texte que lorsque vous choisissez Traduire. Les préférences doivent se limiter au dialecte, au registre, au ton ou à la formulation. L’enregistrement est une action distincte ; les traductions restent privées jusqu’à leur suppression ou celle du compte.</p>

        <h2>Service bêta et disponibilité</h2>
        <p>Les fonctionnalités peuvent changer, échouer ou être temporairement indisponibles. Les fonctionnalités payantes se ferment lorsque le budget mensuel de l’application GlobeGlotter est épuisé et rouvrent au prochain cycle mensuel Europe/Stockholm. Les crédits sont des unités de service, n’ont aucune valeur en espèces et ne garantissent pas une disponibilité ininterrompue.</p>

        <h2>Crédits d’essai</h2>
        <p>Un compte admissible lié à Google ou Microsoft peut recevoir un essai de {contact.trialGrantCredits} crédits. Les inscriptions avec mot de passe uniquement et les inscriptions via API ne reçoivent pas automatiquement de crédits d’essai. Tout abus, toute création de comptes en série, toute automatisation ou toute tentative de contourner les limites peut entraîner une suspension.</p>

        <h2>Votre contenu</h2>
        <p>Vous conservez les droits sur le contenu que vous fournissez. Vous accordez à GlobeGlotter et à ses sous-traitants l’autorisation limitée nécessaire pour héberger, transmettre, analyser, traduire et renvoyer ce contenu dans le cadre des fonctionnalités que vous demandez. Ne vous fiez pas aux traductions générées ni au contenu d’apprentissage pour des décisions médicales, juridiques, liées à la sécurité ou à toute autre décision à enjeux élevés.</p>

        <h2>Cessation d’utilisation</h2>
        <p>Vous pouvez cesser d’utiliser GlobeGlotter et supprimer le contenu stocké au moyen des commandes de compte et de transcription disponibles. GlobeGlotter peut restreindre les comptes qui menacent le service, les autres utilisateurs ou le respect des obligations légales.</p>

        <h2>Contact</h2>
        <p>Les questions concernant les présentes conditions peuvent être envoyées à <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/fr-FR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/fr-FR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Conditions d’utilisation"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Politique de confidentialité</h1>
            <p>Dernière mise à jour le 13 décembre 2026</p>
        </header>
        <p>Vercel héberge le site et transmet les requêtes à l’API hébergée par Fly.io. Ces deux prestataires traitent votre adresse IP et les données envoyées avec chaque requête, par exemple les informations de connexion et le contenu pédagogique. Microsoft Azure stocke les données des comptes, les historiques d’apprentissage, les fichiers importés et les sauvegardes du service en production.</p>
        <aside className="legal-language-notice">
            Cette traduction est fournie à titre de commodité. En cas de divergence avec la version anglaise, la version anglaise prévaut.
            <DocumentLink href="/privacy/english">Lire la version anglaise faisant foi</DocumentLink>.
        </aside>
        <p>ElevenLabs traite le texte lorsque vous choisissez ses voix de lecture. L’audio généré est conservé en mémoire pendant une heure au maximum et n’est pas enregistré dans le stockage de fichiers de GlobeGlotter.</p>


        <h2>Qui contrôle vos données</h2>
        <p><strong>{contact.controllerName}</strong> exploite GlobeGlotter et est le responsable du traitement des données personnelles décrites ici. Contactez <Contact contact={contact} text={text}/> pour toute demande relative à la confidentialité ou à la suppression.</p>

        <h2>Données traitées par GlobeGlotter</h2>
        <ul>
            <li>Informations de compte telles que l’adresse e-mail, l’identifiant interne du compte, la méthode d’authentification et les identifiants de connexion externes Google ou Microsoft.</li>
            <li>Préférences linguistiques, quiz, contenu d’apprentissage, crédits, réservations, transactions d’utilisation et métadonnées de session nécessaires pour fournir et protéger le service.</li>
            <li>Messages de chat avec l’assistant, contexte d’apprentissage sélectionné, réponses générées par IA, actions des outils et modifications proposées nécessaires pour fournir les chats enregistrés. Les demandes adressées à l’assistant sont traitées par OpenAI.</li>
            <li>Pour les sous-titres en direct, l’audio de l’onglet que vous choisissez explicitement, les sous-titres traduits, la langue cible, le minutage et les diagnostics de connexion.</li>
            <li>Si vous activez séparément l’enregistrement des transcriptions, la parole finale dans la langue d’origine, les titres des transcriptions, les horodatages et la langue d’apprentissage sélectionnée.</li>
            <li>Métadonnées de sécurité et d’exploitation telles que l’adresse IP, l’heure de la requête, le statut et les diagnostics d’erreur. Les journaux d’application sont conçus pour ne pas contenir l’audio de l’onglet ni le texte des sous-titres.</li>
        </ul>
        <p>Les analyses opérationnelles de l’assistant enregistrent les noms des modèles et des outils, le nombre de jetons, les durées, les résultats et des identifiants de corrélation pseudonymes. Elles sont configurées de manière à ne pas dupliquer les invites complètes, les réponses, les arguments d’outils ni les résultats d’outils dans le stockage analytique ou la télémétrie.</p>

        <h2>Sous-titres en direct et traitement par les fournisseurs</h2>
        <p>Chrome ne capture l’audio qu’après que vous avez appuyé sur <strong>Démarrer les sous-titres</strong> pour l’onglet actif. En mode Enhanced, l’audio est transmis via GlobeGlotter à OpenAI pour un traitement et une traduction vocale en temps réel. Si l’enregistrement des transcriptions est activé, le même audio est également transmis à ElevenLabs Scribe v2 pour produire la transcription finale de la source. En mode Scribe + Cloudflare, l’audio est transmis via GlobeGlotter à ElevenLabs pour la transcription et les phrases en cours sont envoyées à Cloudflare Workers AI M2M100 pour traduction. L’audio de l’onglet n’est pas écrit dans le stockage de GlobeGlotter.</p>
        <p>Les sous-titres et les phrases reconnues sont affichés de manière transitoire, sauf si vous choisissez séparément d’activer l’enregistrement des transcriptions. OpenAI traite l’audio, les phrases reconnues et les métadonnées de service associées pour les sous-titres Enhanced. ElevenLabs traite ces données lorsque le mode Scribe est actif ou lorsque l’enregistrement des transcriptions Enhanced est activé. La journalisation standard de l’API ElevenLabs est activée, de sorte qu’ElevenLabs peut conserver les données de requête et de journal de service conformément à ses conditions de service et à sa politique de conservation applicables. Google et Microsoft traitent les informations selon leurs propres politiques lorsque vous choisissez leurs services de connexion OAuth.</p>

        <h2>Finalités et base juridique</h2>
        <p>GlobeGlotter utilise ces données pour vous authentifier, fournir les fonctionnalités d’apprentissage et de sous-titrage demandées, maintenir votre contenu, gérer les crédits et le budget de l’application, prévenir les abus, diagnostiquer les pannes et respecter les obligations légales. Le traitement est nécessaire pour fournir le service que vous demandez et pour des intérêts légitimes de sécurité et de fiabilité ; le stockage facultatif des transcriptions repose sur votre choix explicite.</p>

        <h2>Stockage, conservation et suppression</h2>
        <p>L’enregistrement des transcriptions est désactivé par défaut. Lorsqu’il est activé, la parole finale dans la langue d’origine est stockée dans votre compte privé GlobeGlotter jusqu’à ce que vous supprimiez la transcription ou le compte. Le contenu du compte et les relevés de crédits sont conservés tant que le compte est actif et aussi longtemps que raisonnablement nécessaire pour la sécurité, la comptabilité, le traitement des litiges ou les obligations légales. Les copies de sauvegarde dans le cloud et les copies des journaux opérationnels expirent selon les calendriers de conservation configurés, au lieu de disparaître immédiatement.</p>
        <p>Vous pouvez supprimer les transcriptions enregistrées depuis la page Transcripts et utiliser les outils de suppression de gestion du compte après vous être connecté. Vous pouvez également contacter l’adresse ci-dessus. La suppression du contenu ne révoque pas la propre copie d’un fournisseur OAuth ; gérez également cette relation avec Google ou Microsoft.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>Le texte source, les langues et les préférences facultatives de dialecte, registre, ton ou formulation sont transmis via GlobeGlotter à OpenAI uniquement lorsque vous choisissez Traduire. L’extension conserve localement le jeton d’actualisation, les langues choisies et les préférences, mais aucun historique. Une traduction n’est conservée dans votre compte que si vous choisissez Enregistrer, jusqu’à sa suppression ou celle du compte.</p>

        <h2>Données de l’extension Chrome</h2>
        <p>L’extension stocke le minimum de paramètres locaux et de matériel d’authentification nécessaires pour rester connectée, tels que les choix de langue, l’état de session et les jetons Bearer de GlobeGlotter. Elle utilise active-tab, tab-capture, offscreen, scripting, storage, identity et l’accès à glosify.se uniquement pour connecter le compte et afficher des sous-titres traduits sur l’onglet que l’utilisateur démarre.</p>

        <h2>Utilisation limitée du Chrome Web Store</h2>
        <p>L’utilisation et la transmission par GlobeGlotter des informations reçues des API Google respecteront la Chrome Web Store User Data Policy, y compris les exigences de Limited Use. GlobeGlotter ne vend pas les données des utilisateurs de l’extension, ne les utilise pas pour de la publicité personnalisée et ne les transfère pas à des fins de crédit ou de prêt sans lien avec le service.</p>

        <h2>Modifications et questions</h2>
        <p>Les modifications substantielles seront publiées sur cette page avec une nouvelle date d’entrée en vigueur. Pour toute question, demande d’accès, de rectification, de portabilité, d’opposition ou de suppression, contactez <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/fr-FR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/fr-FR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Politique de confidentialité"
export const privacyDescription = "Comment GlobeGlotter et l’extension Chrome GlobeGlotter Live Subtitles traitent les données personnelles."
