import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Soporte de GlobeGlotter</h1><p>Ayuda con la app web beta y la extensión de Chrome.</p></header>
        <p>Escríbenos a <Contact contact={contact} text={text} support/>. Incluye la hora aproximada, la versión del navegador y el mensaje de error que te apareció. No envíes contraseñas, tokens de acceso, audio de pestañas ni texto sensible de la transcripción.</p>
        <p>Para preguntas sobre privacidad, eliminación de transcripciones o eliminación de la cuenta, usa la misma dirección y especifica claramente la solicitud. Si ya iniciaste sesión, primero usa los controles de eliminación integrados cuando estén disponibles.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/es-419/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/es-419/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Soporte"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Términos del servicio</h1><p>Vigente a partir del 10 de agosto de 2026</p></header>
        <aside className="legal-language-notice">
            Esta traducción se proporciona para tu comodidad. Si difiere de la versión en inglés, la versión en inglés prevalece.
            <DocumentLink href="/terms/english">Lee la versión en inglés que rige</DocumentLink>.
        </aside>

        <p>GlobeGlotter es un servicio beta de aprendizaje de idiomas operado por <strong>{contact.controllerName}</strong>. Al usarlo, aceptas usar el servicio de forma legal, mantener tu cuenta segura y subir o transmitir solo material que tengas permitido procesar.</p>

        <p>GlobeGlotter Translator procesa texto solo cuando eliges Traducir. Las preferencias deben limitarse a dialecto, registro, tono o redacción. Guardar es una acción separada; las traducciones guardadas permanecen privadas hasta que las eliminas o eliminas la cuenta.</p>

        <h2>Servicio beta y disponibilidad</h2>
        <p>Las funciones pueden cambiar, fallar o no estar disponibles temporalmente. Las funciones de pago se cierran cuando se agota el presupuesto mensual de la aplicación de GlobeGlotter y vuelven a abrirse en el siguiente período mensual de Europe/Stockholm. Los créditos son unidades del servicio, no tienen valor en efectivo y no garantizan una disponibilidad ininterrumpida.</p>

        <h2>Créditos de prueba</h2>
        <p>Una cuenta elegible vinculada a Google o Microsoft puede recibir una prueba de {contact.trialGrantCredits} créditos. Las cuentas registradas solo con contraseña y las registraciones por API no reciben créditos de prueba automáticos. El abuso, la creación de cuentas duplicadas, la automatización o los intentos de eludir los límites pueden dar lugar a la suspensión.</p>

        <h2>Tu contenido</h2>
        <p>Conservas los derechos sobre el contenido que proporcionas. Le otorgas a GlobeGlotter y a sus procesadores el permiso limitado necesario para alojar, transmitir, analizar, traducir y devolver ese contenido para las funciones que solicitas. No confíes en las traducciones generadas ni en el material de aprendizaje para decisiones médicas, legales, críticas para la seguridad u otras de alto impacto.</p>

        <h2>Finalización del uso</h2>
        <p>Puedes dejar de usar GlobeGlotter y eliminar el contenido almacenado a través de los controles disponibles de cuenta y transcripciones. GlobeGlotter puede restringir cuentas que amenacen el servicio, a otros usuarios o el cumplimiento legal.</p>

        <h2>Contacto</h2>
        <p>Las preguntas sobre estos términos pueden enviarse a <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/es-419/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/es-419/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Términos del servicio"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Política de privacidad</h1>
            <p>Última actualización 13 de diciembre de 2026</p>
        </header>
        <p>Vercel aloja el sitio web y reenvía las solicitudes a la API alojada en Fly.io. Ambos proveedores procesan tu dirección IP y los datos que envías en cada solicitud, como la información de inicio de sesión y el contenido de aprendizaje. Microsoft Azure almacena los datos de las cuentas, los registros de aprendizaje, los archivos que subes y las copias de seguridad del servicio en producción.</p>
        <aside className="legal-language-notice">
            Esta traducción se proporciona para tu comodidad. Si difiere de la versión en inglés, la versión en inglés prevalece.
            <DocumentLink href="/privacy/english">Lee la versión en inglés que rige</DocumentLink>.
        </aside>
        <p>ElevenLabs procesa el texto cuando eliges sus voces de lectura en voz alta. El audio generado se guarda temporalmente en memoria durante una hora como máximo; no se guarda en el almacenamiento de archivos de GlobeGlotter.</p>


        <h2>Quién controla tus datos</h2>
        <p><strong>{contact.controllerName}</strong> opera GlobeGlotter y es el responsable del tratamiento de los datos personales descritos aquí. Contacta a <Contact contact={contact} text={text}/> para solicitudes de privacidad o eliminación.</p>

        <h2>Datos que maneja GlobeGlotter</h2>
        <ul>
            <li>Información de la cuenta, como dirección de correo electrónico, ID interno de la cuenta, método de autenticación e identificadores externos de inicio de sesión de Google o Microsoft.</li>
            <li>Preferencias de idioma, cuestionarios, contenido de aprendizaje, créditos, reservas, transacciones de uso y metadatos de sesión necesarios para prestar y proteger el servicio.</li>
            <li>Mensajes del chat del asistente, contexto de aprendizaje seleccionado, respuestas generadas por IA, acciones de herramientas y cambios propuestos necesarios para ofrecer los chats guardados. Las solicitudes del asistente son procesadas por OpenAI.</li>
            <li>Para subtítulos en vivo, el audio de la pestaña que tú elijas explícitamente, los subtítulos traducidos, el idioma de destino, la temporización y los diagnósticos de conexión.</li>
            <li>Si activas por separado el guardado de transcripciones, el habla finalizada en el idioma original, los títulos de las transcripciones, las marcas de tiempo y el idioma de aprendizaje seleccionado.</li>
            <li>Metadatos de seguridad y operativos como dirección IP, hora de la solicitud, estado y diagnósticos de errores. Los registros de la aplicación están diseñados para no contener audio de la pestaña ni texto de los subtítulos.</li>
        </ul>
        <p>El análisis operativo del asistente registra nombres de modelos y herramientas, recuentos de tokens, tiempos, resultados e identificadores de correlación seudónimos. Está configurado para no duplicar solicitudes completas, respuestas, argumentos de herramientas ni resultados de herramientas en el almacenamiento de analíticas o telemetría.</p>

        <h2>Subtítulos en vivo y procesamiento de proveedores</h2>
        <p>Chrome captura audio solo después de que presionas <strong>Iniciar subtítulos</strong> en la pestaña activa. En modo Enhanced, el audio se transmite a través de GlobeGlotter a OpenAI para el procesamiento y la traducción de voz en tiempo real. Si el guardado de transcripciones está activado, el mismo audio también se transmite a ElevenLabs Scribe v2 para producir la transcripción final en el idioma original. En el modo Scribe + Cloudflare, el audio se transmite a través de GlobeGlotter a ElevenLabs para la transcripción y las frases en evolución se envían a Cloudflare Workers AI M2M100 para su traducción. El audio de la pestaña no se escribe en el almacenamiento de GlobeGlotter.</p>
        <p>Los subtítulos y las frases reconocidas se muestran de forma transitoria, a menos que actives por separado el guardado de transcripciones. OpenAI procesa el audio, las frases reconocidas y los metadatos del servicio relacionados para los subtítulos Enhanced. ElevenLabs procesa esos datos cuando el modo Scribe está activo o cuando el guardado de transcripciones Enhanced está activado. El registro estándar de ElevenLabs API está habilitado, por lo que ElevenLabs puede conservar datos de solicitudes y registros del servicio conforme a sus términos de servicio y política de retención aplicables. Google y Microsoft procesan información conforme a sus propias políticas cuando eliges sus servicios de inicio de sesión OAuth.</p>

        <h2>Finalidades y base jurídica</h2>
        <p>GlobeGlotter usa estos datos para autenticarse contigo, entregarte las funciones solicitadas de aprendizaje y subtítulos, mantener tu contenido, administrar los créditos y el presupuesto de la aplicación, prevenir abusos, solucionar fallas y cumplir con obligaciones legales. El tratamiento es necesario para prestarte el servicio que solicitas y para intereses legítimos de seguridad y fiabilidad; el almacenamiento opcional de transcripciones se basa en tu elección explícita.</p>

        <h2>Almacenamiento, conservación y eliminación</h2>
        <p>El guardado de transcripciones está desactivado de forma predeterminada. Cuando se activa, el habla original finalizada se almacena en tu cuenta privada de GlobeGlotter hasta que elimines la transcripción o la cuenta. El contenido de la cuenta y los registros de créditos se conservan mientras la cuenta esté activa y durante el tiempo que sea razonablemente necesario por motivos de seguridad, contabilidad, gestión de disputas u obligaciones legales. Las copias de respaldo en la nube y de registros operativos caducan según los cronogramas de retención configurados en lugar de desaparecer de inmediato.</p>
        <p>Puedes eliminar las transcripciones guardadas desde la página de Transcripts y usar las herramientas de eliminación de administración de la cuenta después de iniciar sesión. También puedes contactar a la dirección anterior. Eliminar contenido no revoca la propia copia de un proveedor de OAuth; gestiona también esa relación con Google o Microsoft.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>El texto fuente, el idioma y las preferencias opcionales de dialecto, registro, tono o redacción se envían a través de GlobeGlotter a OpenAI solo cuando eliges Traducir. La extensión guarda localmente el token de actualización, los idiomas elegidos y las preferencias, pero no el historial. Una traducción se conserva en tu cuenta solo si eliges Guardar y permanece allí hasta que la elimines o elimines la cuenta.</p>

        <h2>Datos de la extensión Chrome</h2>
        <p>La extensión almacena la configuración local mínima y el material de autenticación necesarios para mantenerse conectada, como las elecciones de idioma, el estado de la sesión y los tokens bearer de GlobeGlotter. Usa active-tab, tab-capture, offscreen, scripting, storage, identity y acceso a glosify.se solo para conectar la cuenta y colocar subtítulos traducidos sobre la pestaña que el usuario inicia.</p>

        <h2>Uso limitado de Chrome Web Store</h2>
        <p>El uso y la transferencia de la información recibida de Google APIs por parte de GlobeGlotter se adherirán a la Política de Datos de Usuario de Chrome Web Store, incluidos los requisitos de Uso Limitado. GlobeGlotter no vende datos de los usuarios de la extensión, no los usa para publicidad personalizada ni los transfiere para fines no relacionados de crédito o préstamos.</p>

        <h2>Cambios y preguntas</h2>
        <p>Los cambios importantes se publicarán en esta página con una nueva fecha de entrada en vigor. Para preguntas, acceso, corrección, portabilidad, oposición o solicitudes de eliminación, contacta a <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/es-419/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/es-419/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Política de privacidad"
export const privacyDescription = "Cómo GlobeGlotter y la extensión Chrome GlobeGlotter Live Subtitles manejan los datos personales."
