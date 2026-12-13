import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>GlobeGlotter Destek</h1><p>Beta web uygulaması ve Chrome uzantısı için yardım.</p></header>
        <p><Contact contact={contact} text={text} support/> adresine e-posta gönderin. Yaklaşık zamanı, tarayıcı sürümünü ve görünen hata mesajını ekleyin. Parola, erişim belirteci, sekme sesi veya hassas transkript metni göndermeyin.</p>
        <p>Gizlilik, transkript silme veya hesap silme soruları için aynı adresi kullanın ve isteğinizi açıkça belirtin. Oturum açmış kullanıcılar, varsa önce yerleşik silme kontrollerini kullanmalıdır.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/tr-TR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/tr-TR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Destek"

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Hizmet Şartları</h1><p>10 Ağustos 2026 itibarıyla geçerlidir</p></header>
        <aside className="legal-language-notice">
            Bu çeviri yalnızca kolaylık sağlamak için sunulmuştur. İngilizce sürümden farklı olması halinde, İngilizce sürüm geçerlidir.
            <DocumentLink href="/terms/english">Geçerli olan İngilizce sürümü okuyun</DocumentLink>.
        </aside>

        <p>GlobeGlotter, <strong>{contact.controllerName}</strong> tarafından işletilen beta bir dil öğrenme hizmetidir. Hizmeti kullanarak, hizmeti yasalara uygun şekilde kullanmayı, hesabınızı güvende tutmayı ve yalnızca işlemeye yetkili olduğunuz içeriği yüklemeyi veya aktarmayı kabul etmiş olursunuz.</p>

        <p>GlobeGlotter Translator metni yalnızca Çevir&apos;i seçtiğinizde işler. Tercihler lehçe, resmiyet, ton veya ifadeyle sınırlı olmalıdır. Kaydetme ayrı bir işlemdir; kaydedilen çeviriler siz çeviriyi veya hesabı silene kadar gizli kalır.</p>

        <h2>Beta hizmeti ve kullanılabilirlik</h2>
        <p>Özellikler değişebilir, başarısız olabilir veya geçici olarak kullanılamayabilir. Ücretli özellikler, GlobeGlotter&apos;ın aylık uygulama bütçesi tükendiğinde kapanır ve bir sonraki Europe/Stockholm aylık döneminde yeniden açılır. Krediler hizmet birimleridir, nakit değeri yoktur ve kesintisiz kullanılabilirlik garanti etmez.</p>

        <h2>Deneme kredileri</h2>
        <p>Google veya Microsoft ile bağlantılı uygun bir hesap bir adet {contact.trialGrantCredits} kredilik deneme hakkı alabilir. Yalnızca parola ile kayıt olanlar ve API kayıtları otomatik olarak deneme kredisi almaz. Kötüye kullanım, birden fazla hesap oluşturma, otomasyon veya sınırları aşma girişimleri askıya alınmayla sonuçlanabilir.</p>

        <h2>İçeriğiniz</h2>
        <p>Sağladığınız içerik üzerindeki haklar sizde kalır. Talep ettiğiniz özellikler için bu içeriği barındırmak, iletmek, analiz etmek, çevirmek ve geri döndürmek amacıyla gerekli olan sınırlı izni GlobeGlotter&apos;a ve onun işlemcilerine verirsiniz. Üretilen çevirilere veya öğrenme materyallerine tıbbi, hukuki, güvenlik açısından kritik ya da diğer yüksek riskli kararlarda güvenmeyin.</p>

        <h2>Kullanımı sonlandırma</h2>
        <p>Mevcut hesap ve transkript kontrolleri üzerinden GlobeGlotter&apos;ı kullanmayı bırakabilir ve depolanan içeriği silebilirsiniz. GlobeGlotter, hizmeti, diğer kullanıcıları veya yasal uyumu tehdit eden hesapları kısıtlayabilir.</p>

        <h2>İletişim</h2>
        <p>Bu şartlarla ilgili sorular <Contact contact={contact} text={text}/> adresine gönderilebilir.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/tr-TR/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/tr-TR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Hizmet Şartları"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Gizlilik Politikası</h1>
            <p>Son güncelleme 13 Aralık 2026</p>
        </header>
        <p>Vercel web sitesini barındırır ve istekleri Fly.io üzerinde çalışan API’ye iletir. Her iki sağlayıcı da IP adresinizi ve istekle birlikte gönderdiğiniz oturum açma bilgileri ve öğrenme içerikleri gibi verileri işler. Microsoft Azure, canlı hizmetin hesap verilerini, öğrenme kayıtlarını, yüklenen dosyaları ve yedeklerini saklar.</p>
        <aside className="legal-language-notice">
            Bu çeviri yalnızca kolaylık sağlamak içindir. İngilizce sürümle farklılık olması halinde İngilizce sürüm geçerlidir.
            <DocumentLink href="/privacy/english">Geçerli İngilizce sürümü okuyun</DocumentLink>.
        </aside>
        <p>Sesli okuma için ElevenLabs seslerini seçtiğinizde metin ElevenLabs tarafından işlenir. Oluşturulan ses en fazla bir saat bellekte tutulur ve GlobeGlotter dosya depolamasına kaydedilmez.</p>


        <h2>Verilerinizi kim kontrol ediyor</h2>
        <p><strong>{contact.controllerName}</strong> GlobeGlotter’ı işletir ve burada açıklanan kişisel veriler için veri sorumlusudur. Gizlilik veya silme talepleri için <Contact contact={contact} text={text}/> ile iletişime geçin.</p>

        <h2>GlobeGlotter’ın işlediği veriler</h2>
        <ul>
            <li>E-posta adresi, dahili hesap kimliği, kimlik doğrulama yöntemi ve Google veya Microsoft harici giriş tanımlayıcıları gibi hesap bilgileri.</li>
            <li>Dil tercihleri, sınavlar, öğrenme içeriği, krediler, rezervasyonlar, kullanım işlemleri ve hizmeti sunmak ve korumak için gerekli oturum meta verileri.</li>
            <li>Asistan sohbet mesajları, seçilen öğrenme bağlamı, AI tarafından oluşturulan yanıtlar, araç işlemleri ve kaydedilmiş sohbetleri sunmak için gereken önerilen değişiklikler. Asistan istekleri OpenAI tarafından işlenir.</li>
            <li>Canlı altyazılar için, açıkça seçtiğiniz sekmedeki ses, çevrilmiş altyazılar, hedef dil, zamanlama ve bağlantı tanılama verileri.</li>
            <li>Transkript kaydını ayrıca etkinleştirirseniz, son hali verilmiş orijinal dil konuşması, transkript başlıkları, zaman damgaları ve seçilen öğrenme dili.</li>
            <li>IP adresi, istek zamanı, durum ve hata tanılama verileri gibi güvenlik ve operasyonel meta veriler. Uygulama günlükleri sekme sesini veya altyazı metnini içermeyecek şekilde tasarlanmıştır.</li>
        </ul>
        <p>Asistan operasyonel analitiği, model ve araç adlarını, token sayılarını, süreleri, sonuçları ve takma adlı ilişkilendirme tanımlayıcılarını kaydeder. Tam istemleri, yanıtları, araç argümanlarını veya araç sonuçlarını analitik depolamasına ya da telemetriye kopyalamayacak şekilde yapılandırılmıştır.</p>

        <h2>Canlı altyazılar ve sağlayıcı işlemleri</h2>
        <p>Chrome, etkin sekme için <strong>Altyazıları başlat</strong> düğmesine bastıktan sonra yalnızca sesi yakalar. Gelişmiş modda ses, gerçek zamanlı konuşma işleme ve çeviri için GlobeGlotter üzerinden OpenAI’ye aktarılır. Transkript kaydı etkinse, aynı ses son hali verilmiş kaynak transkripti oluşturmak için ElevenLabs Scribe v2’ye de aktarılır. Scribe + Cloudflare modunda ses, transkripsiyon için GlobeGlotter üzerinden ElevenLabs’a aktarılır ve gelişen ifadeler çeviri için Cloudflare Workers AI M2M100&apos;a gönderilir. Sekme sesi GlobeGlotter depolamasına yazılmaz.</p>
        <p>Transkript kaydını ayrıca açmadığınız sürece altyazılar ve tanınan ifadeler geçici olarak gösterilir. OpenAI, Gelişmiş altyazılar için ses, tanınan ifadeler ve ilgili hizmet meta verilerini işler. Scribe modu etkin olduğunda veya Gelişmiş transkript kaydı etkinleştirildiğinde ElevenLabs bu verileri işler. Standart ElevenLabs API günlük kaydı etkindir; bu nedenle ElevenLabs, geçerli hizmet koşulları ve saklama politikası kapsamında istek ve hizmet günlüğü verilerini saklayabilir. Google ve Microsoft, OAuth giriş hizmetlerini seçtiğinizde kendi politikaları kapsamında bilgi işler.
</p>

        <h2>Amaçlar ve hukuki dayanak</h2>
        <p>GlobeGlotter bu verileri sizi doğrulamak, talep ettiğiniz öğrenme ve altyazı özelliklerini sunmak, içeriğinizi yönetmek, kredileri ve uygulama bütçesini idare etmek, kötüye kullanımı önlemek, sorunları gidermek ve yasal yükümlülüklere uymak için kullanır. İşleme, talep ettiğiniz hizmeti sağlamak ve meşru güvenlik ile güvenilirlik çıkarları için gereklidir; isteğe bağlı transkript depolama ise açık seçiminize dayanır.</p>

        <h2>Depolama, saklama ve silme</h2>
        <p>Transkript kaydı varsayılan olarak kapalıdır. Etkinleştirildiğinde, son hali verilmiş orijinal konuşma, transkripti veya hesabı siz silene kadar özel GlobeGlotter hesabınızda saklanır. Hesap içeriği ve kredi kayıtları, hesap aktif olduğu sürece ve güvenlik, muhasebe, uyuşmazlık yönetimi veya yasal yükümlülükler için makul ölçüde gerekli olduğu müddetçe saklanır. Bulut yedekleri ve işlem günlüklerinin kopyaları, belirlenen saklama sürelerinin sonunda silinir.</p>
        <p>Oturum açtıktan sonra Transkriptler sayfasından kaydedilmiş transkriptleri silebilir ve hesap yönetimi silme araçlarını kullanabilirsiniz. Ayrıca yukarıdaki adrese de başvurabilirsiniz. İçeriği silmek, bir OAuth sağlayıcısının kendi kopyasını geri almaz; o ilişkiyi de Google veya Microsoft üzerinden yönetin.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>Kaynak metin, diller ve isteğe bağlı lehçe, resmiyet, ton veya ifade tercihleri yalnızca Çevir&apos;i seçtiğinizde GlobeGlotter üzerinden OpenAI&apos;ye gönderilir. Uzantı yenileme belirtecini, seçilen dilleri ve tercihleri yerel olarak saklar; çeviri geçmişini saklamaz. Bir çeviri yalnızca Kaydet&apos;i seçerseniz hesabınızda tutulur ve siz çeviriyi veya hesabı silene kadar korunur.</p>

        <h2>Chrome uzantısı verileri</h2>
        <p>Uzantı, bağlı kalmak için gereken minimum yerel ayarları ve kimlik doğrulama materyallerini depolar; buna dil seçimleri, oturum durumu ve GlobeGlotter bearer token’ları dahildir. Hesabı bağlamak ve kullanıcı tarafından başlatılan sekmenin üzerine çevrilmiş altyazıları yerleştirmek için yalnızca active-tab, tab-capture, offscreen, scripting, storage, identity ve glosify.se erişimini kullanır.</p>

        <h2>Chrome Web Store Sınırlı Kullanım</h2>
        <p>GlobeGlotter’ın Google API’lerinden alınan bilgileri kullanması ve aktarması, Sınırlı Kullanım gereklilikleri dahil olmak üzere Chrome Web Store Kullanıcı Verileri Politikası’na uygun olacaktır. GlobeGlotter, uzantı kullanıcı verilerini satmaz, bunları kişiselleştirilmiş reklamlar için kullanmaz veya ilgisiz kredi ya da borç verme amaçları için aktarmayacaktır.</p>

        <h2>Değişiklikler ve sorular</h2>
        <p>Önemli değişiklikler, yeni bir yürürlük tarihiyle bu sayfada yayımlanacaktır. Sorular, erişim, düzeltme, taşınabilirlik, itiraz veya silme talepleri için <Contact contact={contact} text={text}/> ile iletişime geçin.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/tr-TR/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/tr-TR/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Gizlilik Politikası"
export const privacyDescription = "GlobeGlotter ve GlobeGlotter Live Subtitles Chrome uzantısının kişisel verileri nasıl işlediği."
