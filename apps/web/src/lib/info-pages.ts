// Static pages linked from the footer (spec 2026-12-19 C4). Plain data so the page stays one small component.
// draft: legal text the owner still has to review before launch; the page says so at the top.
export interface InfoSection { heading: string; paras: string[] }
export interface InfoPage { slug: string; title: string; draft: boolean; contact: boolean; sections: InfoSection[] }

// Read where the page renders (build time for the static pages, each request for the footer); blank means not set.
export const contactEmail = (env: Record<string, string | undefined> = process.env): string | null => env.CONTACT_EMAIL?.trim() || null

export const INFO_PAGES: InfoPage[] = [
  {
    slug: 'huong-dan', title: 'Hướng dẫn sử dụng', draft: false, contact: false,
    sections: [
      { heading: 'Tài khoản', paras: [
        'Mọi trang đọc truyện cần đăng nhập. Bạn tạo tài khoản bằng email và mật khẩu ở trang Đăng ký (hoặc đăng nhập bằng Google nếu nút này có trên trang đăng nhập). Quên mật khẩu thì chọn "Quên mật khẩu" để nhận liên kết đặt lại qua email.',
        'Ở màn Tôi, chọn "Sửa hồ sơ" để đổi tên hiển thị và ảnh đại diện.',
      ] },
      { heading: 'Tìm truyện', paras: [
        'Bấm biểu tượng kính lúp ở đầu trang và gõ tên truyện hoặc tác giả: gợi ý hiện ngay khi bạn gõ, Enter để xem mọi kết quả. Trang Khám phá lọc theo thể loại, tag, loại truyện (chữ, tranh, audio), trạng thái và số chương.',
      ] },
      { heading: 'Đọc và nghe', paras: [
        'Trên trang truyện, bấm "Đọc từ đầu" hoặc "Đọc tiếp chương …". "Đọc tiếp" mở lại đúng chỗ bạn đang đọc trong chương. Trên điện thoại, chạm hai lần vào trang để mở thanh công cụ (mục lục, cỡ chữ, màu nền, bình luận, báo lỗi); cuộn hết chương thì chương sau tự nối vào.',
        'Truyện tranh có hai chế độ: cuộn dọc và lật trang (chạm hai bên để lật, chạm giữa để mở menu). Truyện có audio có thêm chế độ Nghe với hẹn giờ tắt và tốc độ phát.',
        'Cài đặt đọc (cỡ chữ, phông, màu nền) được lưu theo tài khoản nên dùng được trên mọi thiết bị.',
      ] },
      { heading: 'Tủ truyện và thông báo', paras: [
        'Truyện bạn đọc nằm ở tab "Đang đọc" của Tủ truyện. Bấm "Theo dõi" ở trang truyện để nhận thông báo khi có chương mới; chuông ở đầu trang cho biết số thông báo chưa đọc.',
        'Thông báo đẩy báo ngay cả khi bạn đã đóng site: ở màn Tôi, khung "Thông báo", bật "Thông báo trên thiết bị này". Trên iPhone, trước hết bấm Chia sẻ, chọn "Thêm vào MH chính", rồi mở Truyện Ơi từ đó. Trong ứng dụng cũng bật ở màn Tôi, khung "Thông báo", rồi chọn cho phép khi điện thoại hỏi. Khung này cũng cho chọn loại thông báo muốn nhận và, nếu có, bật email tóm tắt mỗi ngày.',
      ] },
      { heading: 'Bình luận và đánh giá', paras: [
        'Bạn bình luận cho cả truyện hoặc cho từng chương (ô viết ở cuối chương). Sau khi đọc hoặc nghe ít nhất một chương, bạn chấm điểm 1 đến 5 sao và viết nhận xét. Hãy đọc Quy định nội dung trước khi viết.',
      ] },
      { heading: 'Trở thành tác giả', paras: [
        'Ở màn Tôi, chọn "Đăng ký làm tác giả". Quản trị viên duyệt đơn; được duyệt thì bạn có Khu tác giả để tạo truyện, đăng chương (chữ, ảnh truyện tranh, audio) và hẹn giờ đăng. Khi tạo truyện, bạn chọn đăng dưới tên cá nhân hay tên nhóm. Truyện mới được quản trị viên duyệt trước khi hiện công khai. Trang Thống kê trong Khu tác giả cho biết lượt đọc 30 ngày gần nhất và những chương người đọc hay dừng lại.',
      ] },
    ],
  },
  {
    slug: 'cau-hoi', title: 'Câu hỏi thường gặp', draft: false, contact: true,
    sections: [
      { heading: 'Đọc truyện có mất phí không?', paras: ['Không. Mọi truyện trên site đều đọc và nghe miễn phí.'] },
      { heading: 'Vì sao phải đăng nhập mới đọc được?', paras: ['Để lưu tiến độ đọc, cài đặt đọc và tủ truyện theo tài khoản, và để hạn chế việc sao chép nội dung hàng loạt của tác giả.'] },
      { heading: 'Vì sao tôi không thấy truyện 18+?', paras: ['Truyện 18+ bị ẩn mặc định. Ở màn Tôi, bật "Hiện truyện 18+" và xác nhận bạn đủ 18 tuổi để thấy chúng trong danh sách và mở được trang đọc.'] },
      { heading: 'Vì sao tôi thấy thông báo "Bạn đọc quá nhanh, thử lại sau ít phút"?', paras: ['Để chống công cụ tự động sao chép truyện, mỗi tài khoản đọc được tối đa 60 chương mỗi phút và 600 chương mỗi giờ. Mở lại một chương vừa đọc không bị tính thêm. Đợi vài phút rồi đọc tiếp bình thường.'] },
      { heading: 'Tiến độ đọc của tôi lưu ở đâu?', paras: ['Trên tài khoản của bạn, cập nhật vài giây một lần khi bạn đọc. Đăng nhập trên thiết bị khác là thấy cùng tiến độ.'] },
      { heading: 'Tôi thấy chương lỗi chính tả, thiếu nội dung hoặc ảnh hỏng?', paras: ['Trong trình đọc, mở "Báo lỗi", chọn lý do và gửi. Tác giả nhận thông báo và sửa.'] },
      { heading: 'Bình luận của tôi bị từ chối?', paras: ['Bình luận hoặc nhận xét bị từ chối khi trùng nguyên văn nội dung bạn vừa gửi trong 10 phút, khi có quá 2 đường link, hoặc khi tài khoản đang bị tạm khóa bình luận vì vi phạm Quy định nội dung.'] },
      { heading: 'Truyện của tôi bị đăng lại khi chưa cho phép?', paras: ['Xem trang Bản quyền và khiếu nại: mỗi trang truyện có nút "Báo vi phạm bản quyền".'] },
    ],
  },
  {
    slug: 'lien-he', title: 'Liên hệ', draft: false, contact: true,
    sections: [
      { heading: 'Góp ý và hỗ trợ', paras: [
        'Mọi câu hỏi về tài khoản, lỗi của site hay góp ý, bạn gửi email cho chúng tôi theo địa chỉ dưới đây. Hãy ghi rõ email tài khoản và đường dẫn trang gặp lỗi để chúng tôi hỗ trợ nhanh hơn.',
      ] },
      { heading: 'Những việc có kênh riêng', paras: [
        'Lỗi trong một chương: dùng "Báo lỗi" trong trình đọc. Bình luận hoặc đánh giá vi phạm: bấm "Báo cáo" ngay dưới nội dung đó, hoặc "Báo cáo người này" nếu người viết quấy rối, giả mạo hay spam. Truyện có nội dung vi phạm: dùng nút "Báo cáo truyện" trên trang truyện. Truyện vi phạm bản quyền: dùng nút "Báo vi phạm bản quyền" trên trang truyện. Các kênh này đi thẳng tới người xử lý nên nhanh hơn email.',
      ] },
    ],
  },
  {
    slug: 'dieu-khoan', title: 'Điều khoản sử dụng', draft: true, contact: true,
    sections: [
      { heading: '1. Chấp nhận điều khoản', paras: ['Khi tạo tài khoản hoặc sử dụng site, bạn đồng ý với các điều khoản này, Chính sách bảo mật và Quy định nội dung. Chúng tôi có thể cập nhật điều khoản; thay đổi quan trọng sẽ được thông báo trên site.'] },
      { heading: '2. Tài khoản', paras: ['Bạn chịu trách nhiệm giữ bí mật mật khẩu và mọi hoạt động trên tài khoản của mình. Mỗi người dùng một tài khoản; thông tin đăng ký phải là thật. Bạn phải đủ 18 tuổi để bật hiển thị truyện 18+.'] },
      { heading: '3. Nội dung do người dùng đăng', paras: [
        'Truyện, chương, ảnh, audio, bình luận và đánh giá do tác giả, nhóm dịch và người đọc đăng tải; người đăng chịu trách nhiệm về nội dung đó và cam kết có quyền đăng.',
        'Khi đăng nội dung, bạn cho phép site lưu trữ, hiển thị và phân phối nội dung đó trên site và ứng dụng của site, miễn phí, trong thời gian nội dung còn được đăng. Bạn vẫn giữ quyền tác giả.',
      ] },
      { heading: '4. Hành vi bị cấm', paras: ['Không dùng công cụ tự động để sao chép nội dung hàng loạt, không vượt qua giới hạn tốc độ đọc, không đăng lại truyện khi chưa được phép, không phát tán mã độc, không mạo danh người khác, không spam.'] },
      { heading: '5. Xử lý vi phạm', paras: ['Quản trị viên và điều hành viên có thể ẩn nội dung, tạm khóa bình luận, gỡ truyện hoặc khóa tài khoản vi phạm. Truyện bị gỡ do khiếu nại bản quyền có thể được khôi phục nếu khiếu nại không đúng.'] },
      { heading: '6. Giới hạn trách nhiệm', paras: ['Site được cung cấp miễn phí, "như hiện có". Chúng tôi cố gắng giữ site hoạt động ổn định nhưng không bảo đảm không gián đoạn và không chịu trách nhiệm về nội dung do người dùng đăng.'] },
    ],
  },
  {
    slug: 'bao-mat', title: 'Chính sách bảo mật', draft: true, contact: true,
    sections: [
      { heading: '1. Dữ liệu chúng tôi thu thập', paras: [
        'Thông tin tài khoản: email, tên hiển thị, ảnh đại diện, mật khẩu (chỉ lưu dạng băm); khi đăng nhập bằng Google: tên, email và ảnh từ Google; khi đăng nhập bằng Apple trong ứng dụng: tên và email mà bạn chọn chia sẻ.',
        'Dữ liệu sử dụng: tiến độ đọc và nghe, cài đặt đọc, truyện theo dõi, bình luận, đánh giá, báo cáo, thông báo; với tác giả: truyện, chương và tệp đã tải lên.',
        'Khi bạn bật thông báo đẩy: địa chỉ nhận do trình duyệt của bạn cấp, hoặc với ứng dụng là địa chỉ nhận do dịch vụ Expo cấp và loại máy (Android hay iOS), gắn với phiên đăng nhập trên thiết bị đó. Địa chỉ này bị xóa khi bạn tắt thông báo hoặc đăng xuất; nếu bạn không làm vậy, nó bị xóa cùng phiên đăng nhập đã hết hạn. Riêng với ứng dụng, sau mỗi thông báo đã gửi, địa chỉ này còn được giữ tối đa 2 ngày để kiểm tra thông báo có tới nơi không.',
        'Dữ liệu kỹ thuật: địa chỉ IP và thông tin trình duyệt trong phiên đăng nhập và nhật ký máy chủ, dùng để bảo mật và chống lạm dụng (giới hạn tốc độ). Phiên đăng nhập bị xóa khi bạn đăng xuất, hoặc khoảng 30 ngày sau khi hết hạn.',
      ] },
      { heading: '2. Mục đích sử dụng', paras: ['Vận hành tài khoản và các tính năng đọc, đồng bộ giữa thiết bị, gửi thông báo trên site, thông báo đẩy và email tóm tắt nếu bạn bật, email cần thiết (đặt lại mật khẩu), cho tác giả biết số lượt đọc và số người đọc truyện của họ, chống spam và sao chép hàng loạt, sửa lỗi.'] },
      { heading: '3. Cookie và thống kê', paras: [
        'Site dùng cookie phiên để giữ bạn đăng nhập, và bộ nhớ trình duyệt để lưu giao diện sáng/tối và vài cài đặt nhỏ.',
        'Nếu được bật, Cloudflare Web Analytics đếm lượt truy cập mà không dùng cookie và không theo dõi bạn giữa các site. Lỗi kỹ thuật có thể được gửi tới dịch vụ báo lỗi (Sentry) sau khi đã lược bỏ thông tin cá nhân.',
      ] },
      { heading: '4. Chia sẻ dữ liệu', paras: [
        'Chúng tôi không bán dữ liệu cá nhân. Dữ liệu được lưu tại nhà cung cấp hạ tầng của site (máy chủ, cơ sở dữ liệu, lưu trữ tệp, gửi email) chỉ để vận hành dịch vụ. Tên hiển thị, ảnh đại diện, bình luận và đánh giá của bạn hiện công khai cho người dùng khác. Tác giả xem được số lượt đọc, số người theo dõi và số người đọc tới từng chương của truyện họ đăng. Đó chỉ là số đếm: tác giả không thấy ai đọc tới đâu.',
        'Thông báo đẩy tới trình duyệt đi qua dịch vụ của hãng làm trình duyệt: Google (Chrome), Mozilla (Firefox), Apple (Safari) hoặc Microsoft (Edge). Nội dung được mã hóa, chỉ thiết bị của bạn đọc được. Với truyện 18+, thông báo đẩy và email tóm tắt không ghi tên truyện.',
        'Thông báo đẩy tới ứng dụng đi qua dịch vụ Expo, rồi tới Google (điện thoại Android) hoặc Apple (iPhone). Nội dung được bảo vệ trên đường truyền, nhưng khác với trình duyệt, các dịch vụ này đọc được nội dung đó. Vì vậy với truyện 18+, thông báo gửi đi không có tên truyện và cũng không có đường dẫn tới truyện.',
      ] },
      { heading: '5. Quyền của bạn', paras: ['Bạn sửa tên và ảnh ở "Sửa hồ sơ", tắt thông báo đẩy và email tóm tắt ở màn Tôi; mỗi email tóm tắt cũng có link hủy. Bạn tự xóa tài khoản cùng dữ liệu ở cuối màn "Sửa hồ sơ"; trang "Xóa tài khoản" ghi rõ các bước, dữ liệu bị xóa và dữ liệu được giữ lại. Khiếu nại bản quyền bạn đã gửi được giữ lại sau khi xóa tài khoản. Để nhận bản sao dữ liệu, hãy gửi email từ địa chỉ của tài khoản tới địa chỉ liên hệ dưới đây.'] },
    ],
  },
  {
    slug: 'ban-quyen', title: 'Bản quyền và khiếu nại', draft: true, contact: true,
    sections: [
      { heading: 'Tôn trọng bản quyền', paras: ['Truyện trên site do tác giả và nhóm dịch tự đăng. Người đăng cam kết là tác giả hoặc đã được chủ sở hữu cho phép. Chúng tôi gỡ nội dung vi phạm khi nhận được khiếu nại hợp lệ.'] },
      { heading: 'Cách gửi khiếu nại', paras: [
        'Mở trang truyện vi phạm và bấm "Báo vi phạm bản quyền" (cuối phần giới thiệu). Điền họ tên, email liên hệ, mô tả tác phẩm gốc (là gì, đăng ở đâu, từ khi nào), link bằng chứng nếu có, và xác nhận bạn là chủ sở hữu hoặc người được ủy quyền.',
        'Khiếu nại phải đăng nhập để gửi. Khiếu nại sai sự thật có thể khiến tài khoản bị khóa.',
      ] },
      { heading: 'Quy trình xử lý', paras: [
        'Quản trị viên xem từng khiếu nại và liên hệ qua email bạn để lại nếu cần thêm thông tin. Nếu khiếu nại đúng, truyện bị gỡ khỏi site (không còn trong danh sách, trang truyện và trang đọc không mở được) và tác giả nhận thông báo "đã bị gỡ do khiếu nại bản quyền". Nếu không đủ căn cứ, khiếu nại bị bác và truyện giữ nguyên.',
        'Tác giả cho rằng truyện bị gỡ nhầm có thể gửi email kèm bằng chứng quyền đăng; truyện được khôi phục nếu đúng.',
      ] },
    ],
  },
  {
    slug: 'quy-dinh', title: 'Quy định nội dung', draft: true, contact: true,
    sections: [
      { heading: 'Truyện và chương', paras: [
        'Không đăng nội dung vi phạm pháp luật Việt Nam, kích động bạo lực hoặc thù ghét, xâm hại trẻ em, hay nội dung đăng lại khi chưa được phép. Truyện có cảnh bạo lực hoặc tình dục rõ ràng phải gắn nhãn 18+; truyện 18+ chỉ hiện với người dùng đã xác nhận đủ 18 tuổi.',
        'Truyện mới chờ quản trị viên duyệt trước khi hiện công khai. Tên, bìa, giới thiệu, thể loại và tag phải đúng với nội dung.',
      ] },
      { heading: 'Bình luận và đánh giá', paras: [
        'Tôn trọng tác giả và người đọc khác: không xúc phạm, quấy rối, tiết lộ thông tin cá nhân của người khác, quảng cáo hay spam. Bình luận trùng nguyên văn nội dung bạn vừa gửi trong 10 phút hoặc chứa quá 2 đường link bị từ chối tự động. Hạn chế tiết lộ nội dung truyện (spoil) ở bình luận chung.',
      ] },
      { heading: 'Báo cáo và xử lý', paras: [
        'Bấm "Báo cáo" dưới bình luận hoặc đánh giá vi phạm, "Báo cáo người này" ở cùng chỗ đó để báo người viết, và "Báo cáo truyện" ở trang truyện để báo cả truyện. Người bị báo cáo không biết ai đã báo. Quản trị viên và điều hành viên xem báo cáo, có thể ẩn nội dung, gỡ truyện và tạm khóa quyền bình luận, đánh giá của người vi phạm trong một thời gian; vi phạm nặng hoặc lặp lại có thể bị khóa tài khoản.',
      ] },
    ],
  },
  {
    // The app stores ask for a public page that tells how to delete an account, so this one is not a draft.
    slug: 'xoa-tai-khoan', title: 'Xóa tài khoản', draft: false, contact: true,
    sections: [
      { heading: 'Cách xóa', paras: [
        'Trên web: đăng nhập, mở màn Tôi, chọn "Sửa hồ sơ", kéo xuống cuối và bấm "Xóa tài khoản". Gõ email của tài khoản để xác nhận, rồi bấm "Xóa vĩnh viễn".',
        'Trong ứng dụng Truyện Ơi trên điện thoại: mở màn Tôi, chọn "Sửa hồ sơ", rồi "Xóa tài khoản" và xác nhận như trên.',
        'Tài khoản bị xóa ngay, mọi thiết bị bị đăng xuất và không khôi phục được. Tài khoản quản trị không tự xóa được: cần quản trị viên khác hạ vai trò trước.',
      ] },
      { heading: 'Dữ liệu bị xóa', paras: [
        'Hồ sơ (tên, email, ảnh đại diện, mật khẩu, liên kết với Google hoặc Apple), cài đặt, tiến độ đọc và nghe, truyện theo dõi, thông báo, danh sách chặn, đơn đăng ký tác giả, các báo cáo bạn đã gửi và các báo cáo về bạn.',
        'Mọi bình luận của bạn, kèm các trả lời bên dưới, cùng lượt thích và đánh giá của bạn.',
        'Nếu bạn là tác giả: mọi truyện của bạn cùng các chương, bình luận, đánh giá và khiếu nại về truyện đó. Ảnh và audio đã tải lên được xóa khỏi kho lưu trữ trong lần dọn tự động hằng ngày.',
      ] },
      { heading: 'Dữ liệu được giữ lại', paras: [
        'Khiếu nại bản quyền bạn đã gửi về truyện của người khác (họ tên, email liên hệ, nội dung và link bằng chứng), vì đó là hồ sơ xử lý tranh chấp. Khiếu nại không còn gắn với tài khoản.',
        // Menu names as in support.apple.com/vi-vn/102571.
        'Nếu bạn từng đăng nhập bằng Apple và xóa tài khoản trên web, trong ứng dụng Android, hoặc trên iPhone khi Apple không xác nhận được: Truyện Ơi vẫn còn trong danh sách ứng dụng của Tài khoản Apple của bạn. Để gỡ, trên iPhone mở Cài đặt, chạm vào tên của bạn, chọn "Đăng nhập bằng Apple", chọn Truyện Ơi rồi chạm "Xóa".',
        'Bản sao lưu cơ sở dữ liệu còn chứa dữ liệu cũ tối đa 7 ngày rồi bị xóa.',
        'Thông báo đã gửi cho người khác khi bạn trả lời bình luận của họ có ghi tên hiển thị của bạn; thông báo tự xóa sau 90 ngày.',
        'Thông báo chương mới đã gửi cho người theo dõi truyện của bạn vẫn ghi tên truyện; các thông báo này cũng tự xóa sau 90 ngày.',
        'Nếu bạn đã bật thông báo trong ứng dụng: địa chỉ nhận thông báo của điện thoại, không còn gắn với tài khoản, được giữ tối đa 2 ngày sau thông báo cuối cùng để kiểm tra thông báo có tới nơi không.',
      ] },
      { heading: 'Khi không đăng nhập được', paras: [
        'Hãy thử "Quên mật khẩu" ở trang đăng nhập trước. Nếu vẫn không vào được, gửi email từ địa chỉ của tài khoản tới địa chỉ liên hệ dưới đây và ghi rõ bạn muốn xóa tài khoản.',
        'Tài khoản đang bị khóa thì không đăng nhập được nên không tự xóa được: hãy liên hệ quản trị viên theo cách trên để được xóa.',
      ] },
    ],
  },
]

export const infoPage = (slug: string): InfoPage | null => INFO_PAGES.find((p) => p.slug === slug) ?? null
