import {Contact} from './contact'
import {DocumentLink} from '@/components/document-link'
import type { LegalProps } from "./document"

export function Privacy({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header>
            <h1>Chính sách bảo mật</h1>
            <p>Cập nhật lần cuối ngày 13 tháng 12 năm 2026</p>
        </header>
        <p>Vercel lưu trữ trang web và chuyển tiếp yêu cầu đến API chạy trên Fly.io. Cả hai nhà cung cấp đều xử lý địa chỉ IP và dữ liệu bạn gửi kèm yêu cầu, chẳng hạn như thông tin đăng nhập và nội dung học tập. Microsoft Azure lưu trữ dữ liệu tài khoản, hồ sơ học tập, tệp đã tải lên và các bản sao lưu của dịch vụ chính thức.</p>
        <aside className="legal-language-notice">
            Bản dịch này được cung cấp để thuận tiện. Nếu có khác biệt so với phiên bản tiếng Anh, phiên bản tiếng Anh sẽ được ưu tiên áp dụng.
            <DocumentLink href="/privacy/english">Đọc phiên bản tiếng Anh có hiệu lực</DocumentLink>.
        </aside>
        <p>ElevenLabs xử lý văn bản khi bạn chọn giọng đọc của dịch vụ này. Âm thanh được tạo chỉ lưu trong bộ nhớ tối đa một giờ và không được ghi vào kho tệp của GlobeGlotter.</p>


        <h2>Ai kiểm soát dữ liệu của bạn</h2>
        <p><strong>{contact.controllerName}</strong> vận hành GlobeGlotter và là bên kiểm soát dữ liệu cá nhân được mô tả ở đây. Vui lòng liên hệ <Contact contact={contact} text={text}/> nếu có yêu cầu về quyền riêng tư hoặc xóa dữ liệu.</p>

        <h2>Dữ liệu mà GlobeGlotter xử lý</h2>
        <ul>
            <li>Thông tin tài khoản như địa chỉ email, mã tài khoản nội bộ, phương thức xác thực và các mã định danh đăng nhập ngoài từ Google hoặc Microsoft.</li>
            <li>Tùy chọn ngôn ngữ, bài kiểm tra, nội dung học tập, tín dụng, lượt đặt chỗ, giao dịch sử dụng và siêu dữ liệu phiên cần thiết để cung cấp và bảo vệ dịch vụ.</li>
            <li>Tin nhắn trò chuyện với trợ lý, ngữ cảnh học tập đã chọn, phản hồi do AI tạo ra, các thao tác công cụ và các thay đổi được đề xuất cần thiết để cung cấp các cuộc trò chuyện đã lưu. Các yêu cầu tới trợ lý được xử lý bởi OpenAI.</li>
            <li>Đối với phụ đề trực tiếp, âm thanh từ tab mà bạn chủ động chọn, phụ đề đã dịch, ngôn ngữ đích, thời gian và thông tin chẩn đoán kết nối.</li>
            <li>Nếu bạn bật riêng việc lưu bản ghi, phần nói cuối cùng bằng ngôn ngữ gốc, tiêu đề bản ghi, dấu thời gian và ngôn ngữ học tập đã chọn.</li>
            <li>Siêu dữ liệu bảo mật và vận hành như địa chỉ IP, thời gian yêu cầu, trạng thái và chẩn đoán lỗi. Nhật ký ứng dụng được thiết kế để không chứa âm thanh của tab hoặc văn bản phụ đề.</li>
        </ul>
        <p>Phân tích vận hành của trợ lý ghi nhận tên mô hình và công cụ, số lượng token, thời gian xử lý, kết quả và các mã tương quan giả danh. Hệ thống được cấu hình để không sao chép toàn bộ prompt, phản hồi, đối số công cụ hoặc kết quả công cụ vào bộ lưu trữ phân tích hay telemetry.</p>

        <h2>Phụ đề trực tiếp và xử lý bởi nhà cung cấp</h2>
        <p>Chrome chỉ thu âm thanh sau khi bạn nhấn <strong>Bắt đầu phụ đề</strong> cho tab đang hoạt động. Ở chế độ Nâng cao, âm thanh được truyền qua GlobeGlotter tới OpenAI để xử lý và dịch giọng nói theo thời gian thực. Nếu bật lưu bản ghi, âm thanh đó cũng được truyền tới ElevenLabs Scribe v2 để tạo bản ghi nguồn đã hoàn tất. Ở chế độ Scribe + Cloudflare, âm thanh được truyền qua GlobeGlotter tới ElevenLabs để chuyển lời nói thành văn bản và các cụm từ đang phát triển được gửi tới Cloudflare Workers AI M2M100 để dịch. Âm thanh của tab không được ghi vào bộ lưu trữ của GlobeGlotter.</p>
        <p>Phụ đề và các cụm từ được nhận diện sẽ chỉ hiển thị tạm thời, trừ khi bạn chọn riêng việc lưu bản ghi. OpenAI xử lý âm thanh, các cụm từ được nhận diện và siêu dữ liệu dịch vụ liên quan cho phụ đề Nâng cao. ElevenLabs xử lý dữ liệu đó khi chế độ Scribe đang hoạt động hoặc khi tính năng lưu bản ghi Nâng cao được bật. Việc ghi nhật ký tiêu chuẩn của ElevenLabs API được bật, vì vậy ElevenLabs có thể lưu giữ dữ liệu yêu cầu và nhật ký dịch vụ theo các điều khoản dịch vụ và chính sách lưu giữ dữ liệu áp dụng của họ. Google và Microsoft xử lý thông tin theo các chính sách riêng của họ khi bạn chọn dịch vụ đăng nhập OAuth của họ.</p>

        <h2>Mục đích và cơ sở pháp lý</h2>
        <p>GlobeGlotter sử dụng dữ liệu này để xác thực bạn, cung cấp các tính năng học tập và phụ đề theo yêu cầu, duy trì nội dung của bạn, quản lý tín dụng và ngân sách ứng dụng, ngăn chặn lạm dụng, khắc phục sự cố và tuân thủ các nghĩa vụ pháp lý. Việc xử lý là cần thiết để cung cấp dịch vụ bạn yêu cầu và vì các lợi ích hợp pháp về bảo mật và độ tin cậy; việc lưu trữ bản ghi tùy chọn dựa trên lựa chọn rõ ràng của bạn.</p>

        <h2>Lưu trữ, thời hạn giữ và xóa</h2>
        <p>Tính năng lưu bản ghi mặc định là tắt. Khi được bật, phần nói gốc đã hoàn tất sẽ được lưu trong tài khoản GlobeGlotter riêng tư của bạn cho đến khi bạn xóa bản ghi hoặc tài khoản. Nội dung tài khoản và hồ sơ tín dụng được lưu giữ trong khi tài khoản còn hoạt động và trong thời gian hợp lý cần thiết cho bảo mật, kế toán, xử lý tranh chấp hoặc nghĩa vụ pháp lý. Bản sao sao lưu đám mây và nhật ký vận hành sẽ hết hạn theo lịch lưu giữ đã cấu hình thay vì biến mất ngay lập tức.</p>
        <p>Bạn có thể xóa các bản ghi đã lưu từ trang Bản ghi và sử dụng các công cụ xóa trong quản lý tài khoản sau khi đăng nhập. Bạn cũng có thể liên hệ theo địa chỉ ở trên. Việc xóa nội dung không hủy bản sao mà nhà cung cấp OAuth của bạn đang giữ; hãy quản lý mối quan hệ đó với Google hoặc Microsoft.</p>

        <h2>GlobeGlotter Translator</h2>
        <p>Văn bản nguồn, ngôn ngữ và tùy chọn về phương ngữ, mức độ trang trọng, giọng điệu hoặc cách diễn đạt chỉ được gửi qua GlobeGlotter tới OpenAI khi bạn chọn Dịch. Tiện ích lưu cục bộ token làm mới, ngôn ngữ và tùy chọn, nhưng không lưu lịch sử. Bản dịch chỉ được giữ trong tài khoản khi bạn chọn Lưu, cho đến khi bạn xóa bản dịch hoặc tài khoản.</p>

        <h2>Dữ liệu của tiện ích Chrome</h2>
        <p>Tiện ích lưu trữ các cài đặt cục bộ tối thiểu và thông tin xác thực cần thiết để duy trì kết nối, chẳng hạn như lựa chọn ngôn ngữ, trạng thái phiên và token bearer của GlobeGlotter. Tiện ích chỉ sử dụng active-tab, tab-capture, offscreen, scripting, storage, identity và truy cập glosify.se để kết nối tài khoản và hiển thị phụ đề đã dịch phủ lên tab mà người dùng bắt đầu.</p>

        <h2>Sử dụng giới hạn của Chrome Web Store</h2>
        <p>Việc GlobeGlotter sử dụng và chuyển giao thông tin nhận được từ Google APIs sẽ tuân thủ Chính sách Dữ liệu Người dùng của Chrome Web Store, bao gồm các yêu cầu Sử dụng Giới hạn. GlobeGlotter không bán dữ liệu người dùng của tiện ích, không sử dụng dữ liệu đó cho quảng cáo cá nhân hóa, và không chuyển giao dữ liệu đó cho các mục đích tín dụng hoặc cho vay không liên quan.</p>

        <h2>Thay đổi và câu hỏi</h2>
        <p>Các thay đổi quan trọng sẽ được công bố trên trang này cùng ngày có hiệu lực mới. Nếu có câu hỏi, yêu cầu truy cập, chỉnh sửa, di chuyển dữ liệu, phản đối hoặc xóa dữ liệu, vui lòng liên hệ <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/vi-VN/terms">{text["Legal.TermsOfService"]}</DocumentLink>
            <DocumentLink href="/vi-VN/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const privacyTitle = "Chính sách bảo mật"
export const privacyDescription = "Cách GlobeGlotter và tiện ích Chrome GlobeGlotter Live Subtitles xử lý dữ liệu cá nhân."

export function Terms({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Điều khoản dịch vụ</h1><p>Có hiệu lực từ ngày 10 tháng 8 năm 2026</p></header>
        <aside className="legal-language-notice">
            Bản dịch này chỉ được cung cấp để thuận tiện. Nếu có khác biệt so với bản tiếng Anh, bản tiếng Anh sẽ được áp dụng.
            <DocumentLink href="/terms/english">Đọc bản tiếng Anh có giá trị pháp lý</DocumentLink>.
        </aside>

        <p>GlobeGlotter là một dịch vụ học ngôn ngữ ở giai đoạn beta do <strong>{contact.controllerName}</strong> vận hành. Khi sử dụng dịch vụ, bạn đồng ý sử dụng dịch vụ một cách hợp pháp, giữ an toàn cho tài khoản của mình và chỉ tải lên hoặc phát trực tuyến những tài liệu mà bạn được phép xử lý.</p>

        <p>GlobeGlotter Translator chỉ xử lý văn bản khi bạn chọn Dịch. Tùy chọn phải giới hạn ở phương ngữ, mức độ trang trọng, giọng điệu hoặc cách diễn đạt. Lưu là một thao tác riêng; bản dịch đã lưu được giữ riêng tư đến khi bạn xóa bản dịch hoặc tài khoản.</p>

        <h2>Dịch vụ beta và tình trạng khả dụng</h2>
        <p>Các tính năng có thể thay đổi, gặp lỗi hoặc tạm thời không khả dụng. Các tính năng trả phí sẽ ngừng hoạt động khi ngân sách ứng dụng hàng tháng của GlobeGlotter bị sử dụng hết và sẽ mở lại vào kỳ hàng tháng tiếp theo theo múi giờ Europe/Stockholm. Credits là đơn vị dịch vụ, không có giá trị quy đổi thành tiền mặt và không bảo đảm dịch vụ luôn hoạt động liên tục.</p>

        <h2>Credits dùng thử</h2>
        <p>Một tài khoản đủ điều kiện được liên kết với Google hoặc Microsoft có thể nhận một lượt dùng thử {contact.trialGrantCredits} credits. Các tài khoản đăng ký chỉ bằng mật khẩu và API sẽ không tự động nhận credits dùng thử. Việc lạm dụng, tạo nhiều tài khoản, tự động hóa hoặc cố gắng vượt giới hạn có thể dẫn đến việc bị tạm ngưng.</p>

        <h2>Nội dung của bạn</h2>
        <p>Bạn vẫn giữ các quyền đối với nội dung bạn cung cấp. Bạn cấp cho GlobeGlotter và các bên xử lý của mình quyền hạn chế cần thiết để lưu trữ, truyền tải, phân tích, dịch và trả lại nội dung đó cho các tính năng bạn yêu cầu. Không nên dựa vào các bản dịch hoặc tài liệu học tập do hệ thống tạo ra cho các quyết định y tế, pháp lý, an toàn quan trọng hoặc các quyết định có mức độ rủi ro cao khác.</p>

        <h2>Chấm dứt sử dụng</h2>
        <p>Bạn có thể ngừng sử dụng GlobeGlotter và xóa nội dung đã lưu thông qua các công cụ quản lý tài khoản và bản ghi hội thoại hiện có. GlobeGlotter có thể hạn chế các tài khoản gây nguy hại cho dịch vụ, người dùng khác hoặc việc tuân thủ pháp luật.</p>

        <h2>Liên hệ</h2>
        <p>Các câu hỏi về những điều khoản này có thể được gửi tới <Contact contact={contact} text={text}/>.</p>

        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/vi-VN/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/vi-VN/support">{text["Legal.Support"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const termsTitle = "Điều khoản dịch vụ"

export function Support({ contact, text }: LegalProps) {
    return (
        <article className="legal-document">
        <header><h1>Hỗ trợ GlobeGlotter</h1><p>Trợ giúp cho ứng dụng web beta và tiện ích mở rộng Chrome.</p></header>
        <p>Gửi email đến <Contact contact={contact} text={text} support/>. Hãy bao gồm thời gian ước chừng, phiên bản trình duyệt và thông báo lỗi hiển thị. Không gửi mật khẩu, mã truy cập, âm thanh từ tab hoặc văn bản bản ghi nhạy cảm.</p>
        <p>Đối với các câu hỏi về quyền riêng tư, xóa bản chép lời hoặc xóa tài khoản, hãy dùng cùng địa chỉ này và nêu rõ yêu cầu. Người dùng đã đăng nhập nên ưu tiên dùng các tùy chọn xóa có sẵn trong ứng dụng trước khi có thể.</p>
        <nav className="legal-links" aria-label={text["Legal.Label"]}>
            <DocumentLink href="/vi-VN/privacy">{text["Legal.PrivacyPolicy"]}</DocumentLink>
            <DocumentLink href="/vi-VN/terms">{text["Legal.TermsOfService"]}</DocumentLink>
        </nav>
    </article>
    )
}
export const supportTitle = "Hỗ trợ"
