export interface StudentStory {
  id: string;
  title: string;
  desc: string;
  badge: string;
  date: string;
  gradient: string;
  courseKeyword: string;
  highlights: string[];
  sections: {
    heading: string;
    body: string;
  }[];
}

export const STUDENT_STORIES: StudentStory[] = [
  {
    id: 'story-1',
    title: 'ECMS ĐỒNG HÀNH CÙNG HƠN 200 SINH VIÊN THI THỬ TOEIC',
    desc: 'Trong chương trình thi thử TOEIC đánh giá năng lực vừa qua, ECMS đã phối hợp tổ chức kỳ thi mô phỏng chuẩn quốc tế giúp các bạn sinh viên xác định trình độ và lộ trình ôn luyện hiệu quả.',
    badge: 'THI THỬ ĐÁNH GIÁ NĂNG LỰC',
    date: '12/2026',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #3b82f6 100%)',
    courseKeyword: 'toeic',
    highlights: [
      'Hơn 200 sinh viên tham gia trực tiếp',
      'Đề thi mô phỏng chuẩn format IIG mới nhất',
      'Trả kết quả & phân tích điểm mạnh/yếu từng kỹ năng',
      'Tư vấn lộ trình cá nhân hóa miễn phí 1-1',
    ],
    sections: [
      {
        heading: '1. Không khí phòng thi nghiêm túc chuẩn quốc tế',
        body: 'Chương trình thi thử TOEIC được ECMS tổ chức nhằm mang đến cho các bạn sinh viên trải nghiệm thực tế nhất trước khi bước vào kỳ thi chính thức. Từ khâu làm thủ tục, phát đề, kiểm soát thời gian đến âm thanh phòng nghe đều tuân thủ nghiêm ngặt quy chuẩn phòng thi thật.',
      },
      {
        heading: '2. Phân tích chi tiết năng lực sau bài thi',
        body: 'Ngay sau khi hoàn thành bài thi, hệ thống chấm điểm và đội ngũ giảng viên ECMS tiến hành tổng hợp kết quả, chỉ ra từng phần kỹ năng mà thí sinh còn mất điểm (như Part 2, Part 5 hay quản lý thời gian Part 7). Nhờ đó mỗi bạn đều nắm rõ xuất phát điểm của mình.',
      },
      {
        heading: '3. Lộ trình bứt phá điểm số cùng ECMS',
        body: 'Dựa trên kết quả thi thử, các bạn sinh viên được tư vấn lộ trình học phù hợp với mục tiêu đầu ra 550+, 700+ hoặc 850+ TOEIC 4 kỹ năng, giúp tiết kiệm thời gian và tối ưu chi phí ôn luyện.',
      },
    ],
  },
  {
    id: 'story-2',
    title: 'ECMS WORKSHOP: TRẢI NGHIỆM GIAO TIẾP TIẾNG ANH THỰC TẾ',
    desc: 'Hoạt động ngoại khóa cuối tuần giúp học viên thực hành phản xạ giao tiếp tiếng Anh tự nhiên cùng giáo viên bản ngữ thông qua các trò chơi tương tác và thảo luận nhóm.',
    badge: 'HOẠT ĐỘNG NGOẠI KHÓA',
    date: '11/2026',
    gradient: 'linear-gradient(135deg, #0d9488 0%, #14b8a6 100%)',
    courseKeyword: 'giao tiếp',
    highlights: [
      '100% môi trường giao tiếp tiếng Anh tự nhiên',
      'Thực hành phản xạ qua tình huống đời sống & công việc',
      'Sửa phát âm và ngữ điệu trực tiếp cùng giảng viên',
      'Kết nối cộng đồng học viên năng động tại ECMS',
    ],
    sections: [
      {
        heading: '1. Phá bỏ rào cản ngại nói tiếng Anh',
        body: 'Nhiều học viên dù nắm vững ngữ pháp nhưng vẫn lúng túng khi giao tiếp thực tế. Workshop cuối tuần tại ECMS tạo ra một không gian cởi mở, vui vẻ để mọi người tự tin cất tiếng nói mà không sợ sai.',
      },
      {
        heading: '2. Học qua trải nghiệm và tương tác nhóm',
        body: 'Thay vì học thụ động, học viên được chia nhóm tham gia các thử thách đóng vai (role-play), thuyết trình nhanh và trò chơi ngôn ngữ. Mỗi hoạt động đều được giảng viên theo sát để chỉnh phát âm và gợi ý cách diễn đạt tự nhiên như người bản xứ.',
      },
      {
        heading: '3. Duy trì thói quen sử dụng tiếng Anh mỗi tuần',
        body: 'Sau buổi workshop, nhiều học viên đã hình thành thói quen giao tiếp bằng tiếng Anh cùng bạn học và tiếp tục tham gia các câu lạc bộ speaking miễn phí hàng tuần tại trung tâm.',
      },
    ],
  },
  {
    id: 'story-3',
    title: 'THI THỬ IELTS ĐỊNH KỲ: ĐÁNH GIÁ NĂNG LỰC, THEO DÕI TIẾN ĐỘ',
    desc: 'Kỳ thi thử IELTS định kỳ mỗi tháng là một trong những hoạt động học tập được học viên ECMS yêu thích nhất để làm quen áp lực phòng thi thật và bứt phá band điểm.',
    badge: 'RECAP KỲ THI THỬ',
    date: '11/2026',
    gradient: 'linear-gradient(135deg, #7c3aed 0%, #a855f7 100%)',
    courseKeyword: 'ielts',
    highlights: [
      'Đủ 4 kỹ năng Listening, Reading, Writing, Speaking',
      'Chấm chữa Writing & Speaking chi tiết theo 4 tiêu chí',
      'Theo dõi biểu đồ tiến bộ band điểm qua từng tháng',
      'Tặng học bổng khuyến khích cho học viên đạt điểm cao',
    ],
    sections: [
      {
        heading: '1. Trải nghiệm trọn vẹn 4 kỹ năng IELTS',
        body: 'Kỳ thi thử IELTS định kỳ tại ECMS được thiết kế bám sát cấu trúc đề thi học thuật mới nhất. Đặc biệt, phần thi Speaking được tổ chức phỏng vấn 1-1 trực tiếp với giảng viên có chứng chỉ IELTS 8.0+ để đánh giá sát nhất khả năng phản xạ của học viên.',
      },
      {
        heading: '2. Chấm chữa kỹ lưỡng từng tiêu chí',
        body: 'Bài thi Writing và Speaking không chỉ được chấm điểm tổng mà còn được nhận xét chi tiết theo 4 tiêu chí: Task Achievement/Response, Coherence & Cohesion, Lexical Resource và Grammatical Range & Accuracy.',
      },
      {
        heading: '3. Động lực chinh phục mục tiêu 7.0 - 8.0+',
        body: 'Việc thi thử đều đặn mỗi tháng giúp học viên kiểm soát tốt tâm lý phòng thi, cải thiện tốc độ làm bài và nhìn thấy sự tiến bộ rõ rệt của bản thân qua từng giai đoạn học tập.',
      },
    ],
  },
];
