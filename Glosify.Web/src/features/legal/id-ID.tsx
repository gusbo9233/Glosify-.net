import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Dukungan GlobeGlotter</h1><p>Bantuan untuk aplikasi web beta dan ekstensi Chrome.</p></header>
        <p>Email <Contact contact={contact} text={text} support/>. Sertakan perkiraan waktu, versi browser, dan pesan kesalahan yang ditampilkan. Jangan kirim kata sandi, token akses, audio tab, atau teks transkrip sensitif.</p>
        <p>Untuk pertanyaan tentang privasi, penghapusan transkrip, atau penghapusan akun, gunakan alamat yang sama dan jelaskan permintaannya dengan jelas. Pengguna yang sudah masuk harus terlebih dahulu menggunakan kontrol penghapusan bawaan jika tersedia.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/id-ID/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/id-ID/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Dukungan"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Kebijakan Privasi</h1>
            <p>Terakhir diperbarui 13 Desember 2026</p>
        </header>
        <p>Vercel menyediakan hosting untuk situs web dan meneruskan permintaan ke API yang berjalan di Fly.io. Kedua penyedia ini memproses alamat IP Anda dan data yang Anda kirim bersama permintaan, seperti informasi masuk dan materi pembelajaran. Microsoft Azure menyimpan data akun, catatan pembelajaran, berkas yang diunggah, dan cadangan layanan produksi.</p>
        <aside className="legal-language-notice">
            Terjemahan ini disediakan untuk kenyamanan. Jika berbeda dari versi bahasa Inggris, versi bahasa Inggris yang berlaku.
            <DocumentLink href="/privacy/english">Baca versi bahasa Inggris yang berlaku</DocumentLink>.
        </aside>
        <p>ElevenLabs memproses teks saat Anda memilih suara bacaannya. Audio yang dihasilkan disimpan dalam memori hingga satu jam dan tidak disimpan di penyimpanan berkas GlobeGlotter.</p>


        <h2>Siapa yang mengendalikan data Anda</h2>
        <p><strong>{contact.controllerName}</strong> mengoperasikan GlobeGlotter dan merupakan pengendali data pribadi yang dijelaskan di sini. Hubungi <Contact contact={contact} text={text}/> untuk permintaan privasi atau penghapusan.</p>

        <h2>Data yang ditangani GlobeGlotter</h2>
        <ul>
            <li>Informasi akun seperti alamat email, ID akun internal, metode autentikasi, dan pengenal login eksternal Google atau Microsoft.</li>
            <li>Preferensi bahasa, kuis, konten pembelajaran, kredit, reservasi, transaksi penggunaan, dan metadata sesi yang diperlukan untuk menyediakan dan melindungi layanan.</li>
            <li>Pesan obrolan asisten, konteks pembelajaran yang dipilih, balasan yang dihasilkan AI, tindakan alat, dan perubahan yang diusulkan yang diperlukan untuk menyediakan obrolan tersimpan. Permintaan asisten diproses oleh OpenAI.</li>
            <li>Untuk subtitle langsung, audio dari tab yang secara eksplisit Anda pilih, teks terjemahan, bahasa target, waktu, dan diagnostik koneksi.</li>
            <li>Jika Anda secara terpisah mengaktifkan penyimpanan transkrip, ucapan asli yang telah diselesaikan, judul transkrip, stempel waktu, dan bahasa pembelajaran yang dipilih.</li>
            <li>Metadata keamanan dan operasional seperti alamat IP, waktu permintaan, status, dan diagnostik kesalahan. Log aplikasi dirancang agar tidak berisi audio tab atau teks subtitle.</li>
        </ul>
        <p>Analitik operasional asisten mencatat nama model dan alat, jumlah token, waktu proses, hasil, dan pengenal korelasi pseudonim. Pengaturannya dibuat agar tidak menyalin prompt lengkap, respons, argumen alat, atau hasil alat ke penyimpanan analitik atau telemetri.</p>

        <h2>Subtitle langsung dan pemrosesan penyedia</h2>
        <p>Chrome hanya menangkap audio setelah Anda menekan <strong>Mulai subtitle</strong> untuk tab aktif. Dalam mode Ditingkatkan, audio dialirkan melalui GlobeGlotter ke OpenAI untuk pemrosesan dan penerjemahan ucapan secara waktu nyata. Jika penyimpanan transkrip diaktifkan, audio yang sama juga dialirkan ke ElevenLabs Scribe v2 untuk menghasilkan transkrip sumber yang telah diselesaikan. Dalam mode Scribe + Cloudflare, audio dialirkan melalui GlobeGlotter ke ElevenLabs untuk transkripsi dan frasa yang sedang berkembang dikirim ke Cloudflare Workers AI M2M100 untuk diterjemahkan. Audio tab tidak ditulis ke penyimpanan GlobeGlotter.</p>
        <p>Subtitle dan frasa yang dikenali ditampilkan sementara kecuali Anda secara terpisah memilih untuk mengaktifkan penyimpanan transkrip. OpenAI memproses audio, frasa yang dikenali, dan metadata layanan terkait untuk subtitle Ditingkatkan. ElevenLabs memproses data tersebut saat mode Scribe aktif atau saat penyimpanan transkrip Ditingkatkan diaktifkan. Pencatatan standar API ElevenLabs diaktifkan, sehingga ElevenLabs dapat menyimpan data permintaan dan log layanan sesuai dengan ketentuan layanan dan kebijakan retensi yang berlaku. Google dan Microsoft memproses informasi berdasarkan kebijakan mereka sendiri saat Anda memilih layanan masuk OAuth mereka.</p>

        <h2>Tujuan dan dasar hukum</h2>
        <p>GlobeGlotter menggunakan data ini untuk mengautentikasi Anda, menyediakan fitur pembelajaran dan subtitle yang diminta, memelihara konten Anda, mengelola kredit dan anggaran aplikasi, mencegah penyalahgunaan, menelusuri kegagalan, dan mematuhi kewajiban hukum. Pemrosesan diperlukan untuk menyediakan layanan yang Anda minta dan untuk kepentingan keamanan serta keandalan yang sah; penyimpanan transkrip opsional didasarkan pada pilihan tegas Anda.</p>

        <h2>Penyimpanan, retensi, dan penghapusan</h2>
        <p>Penyimpanan transkrip dinonaktifkan secara default. Saat diaktifkan, ucapan asli yang telah diselesaikan disimpan di akun pribadi GlobeGlotter Anda sampai Anda menghapus transkrip atau akun. Konten akun dan catatan kredit disimpan selama akun aktif dan selama secara wajar diperlukan untuk keamanan, akuntansi, penanganan sengketa, atau kewajiban hukum. Cadangan cloud dan salinan log operasional kedaluwarsa sesuai jadwal retensi yang dikonfigurasi, bukan langsung hilang.</p>
        <p>Anda dapat menghapus transkrip tersimpan dari halaman Transkrip dan menggunakan alat penghapusan pengelolaan akun setelah masuk. Anda juga dapat menghubungi alamat di atas. Menghapus konten tidak membatalkan salinan milik penyedia OAuth; kelola hubungan tersebut dengan Google atau Microsoft juga.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>Teks sumber, bahasa, serta preferensi opsional untuk dialek, ragam, nada, atau pilihan kata dikirim melalui GlobeGlotter ke OpenAI hanya saat Anda memilih Terjemahkan. Ekstensi menyimpan token penyegaran, bahasa, dan preferensi secara lokal, tetapi tidak menyimpan riwayat. Terjemahan disimpan di akun hanya jika Anda memilih Simpan, hingga terjemahan atau akun dihapus.</p>

        <h2>Data ekstensi Chrome</h2>
        <p>Ekstensi menyimpan pengaturan lokal minimum dan materi autentikasi yang diperlukan untuk tetap terhubung, seperti pilihan bahasa, status sesi, dan token bearer GlobeGlotter. Ekstensi menggunakan akses active-tab, tab-capture, offscreen, scripting, storage, identity, dan glosify.se hanya untuk menghubungkan akun dan menampilkan subtitle terjemahan di atas tab yang dimulai pengguna.</p>

        <h2>Penggunaan Terbatas Chrome Web Store</h2>
        <p>Penggunaan dan transfer informasi oleh GlobeGlotter yang diterima dari Google APIs akan mematuhi Kebijakan Data Pengguna Chrome Web Store, termasuk persyaratan Penggunaan Terbatas. GlobeGlotter tidak menjual data pengguna ekstensi, tidak menggunakannya untuk periklanan yang dipersonalisasi, dan tidak mentransfernya untuk tujuan kredit atau pinjaman yang tidak terkait.</p>

        <h2>Perubahan dan pertanyaan</h2>
        <p>Perubahan material akan dipublikasikan di halaman ini dengan tanggal berlaku baru. Untuk pertanyaan, akses, koreksi, portabilitas, keberatan, atau permintaan penghapusan, hubungi <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/id-ID/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/id-ID/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Kebijakan Privasi"
export const privacyDescription = "Bagaimana GlobeGlotter dan ekstensi Chrome GlobeGlotter Live Subtitles menangani data pribadi."

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Ketentuan Layanan</h1><p>Berlaku efektif 10 Agustus 2026</p></header>
        <aside className="legal-language-notice">
            Terjemahan ini disediakan untuk kemudahan. Jika berbeda dari versi bahasa Inggris, versi bahasa Inggris yang berlaku.
            <DocumentLink href="/terms/english">Baca versi bahasa Inggris yang berlaku</DocumentLink>.
        </aside>

        <p>GlobeGlotter adalah layanan pembelajaran bahasa beta yang dioperasikan oleh <strong>{contact.controllerName}</strong>. Dengan menggunakan layanan ini, Anda setuju untuk menggunakan layanan secara sah, menjaga keamanan akun Anda, dan mengunggah atau men-stream hanya materi yang Anda berwenang untuk memprosesnya.</p>

        <p>GlobeGlotter Translator memproses teks hanya saat Anda memilih Terjemahkan. Preferensi harus terbatas pada dialek, ragam, nada, atau pilihan kata. Menyimpan adalah tindakan terpisah; terjemahan tersimpan tetap pribadi sampai Anda menghapusnya atau menghapus akun.</p>

        <h2>Layanan beta dan ketersediaan</h2>
        <p>Fitur dapat berubah, gagal, atau sementara tidak tersedia. Fitur berbayar ditutup ketika anggaran aplikasi bulanan GlobeGlotter habis dan dibuka kembali pada periode bulanan Europe/Stockholm berikutnya. Kredit adalah unit layanan, tidak memiliki nilai tunai, dan tidak menjamin ketersediaan tanpa gangguan.</p>

        <h2>Kredit percobaan</h2>
        <p>Akun yang memenuhi syarat yang ditautkan ke Google atau Microsoft dapat menerima satu kredit percobaan sebesar {contact.trialGrantCredits} kredit. Pendaftaran hanya dengan kata sandi dan pendaftaran API tidak menerima kredit percobaan otomatis. Penyalahgunaan, pembuatan banyak akun duplikat, otomatisasi, atau upaya untuk menghindari batasan dapat mengakibatkan penangguhan.</p>

        <h2>Konten Anda</h2>
        <p>Anda tetap memegang hak atas konten yang Anda berikan. Anda memberikan kepada GlobeGlotter dan pemrosesnya izin terbatas yang diperlukan untuk menampung, mengirim, menganalisis, menerjemahkan, dan mengembalikan konten tersebut untuk fitur yang Anda minta. Jangan mengandalkan terjemahan atau materi pembelajaran yang dihasilkan untuk keputusan medis, hukum, keselamatan kritis, atau keputusan penting lainnya yang berisiko tinggi.</p>

        <h2>Penghentian penggunaan</h2>
        <p>Anda dapat berhenti menggunakan GlobeGlotter dan menghapus konten yang disimpan melalui kontrol akun dan transkrip yang tersedia. GlobeGlotter dapat membatasi akun yang mengancam layanan, pengguna lain, atau kepatuhan hukum.</p>

        <h2>Kontak</h2>
        <p>Pertanyaan tentang ketentuan ini dapat dikirim ke <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/id-ID/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/id-ID/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Ketentuan Layanan"
