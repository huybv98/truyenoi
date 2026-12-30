import type { AdminUser, Comment, Genre, Moderation, Review, StoryDetail, StoryType } from '@truyenoi/api/types'
import { tagOf } from '@truyenoi/api/tags'
import { authorRefOf, slugify } from '@truyenoi/api/text'
import type { ApplicationRow, ClaimRow, ReportRow, ReviewReportRow } from '@/server/repo'

// Fixed clock so mock data and tests are stable.
export const MOCK_NOW = '2026-12-10T08:00:00Z'

export const MOCK_USER_ID = 'u1'


interface Proto {
  id: string; t: string; a: string; type: StoryType; g: string[]; st: string; ch: number; v: number; f: string
  audio?: boolean; up: number; cr: number; cm: number; tr?: boolean; adult?: boolean; desc: string
}

export interface MockStory extends Omit<StoryDetail, 'viewer' | 'latestChapters' | 'firstAudioN' | 'tags'> {
  protoId: string
  ownerId: string | null
  moderation: Moderation
  moderationNote: string | null
  progress: { read: number | null; listen: number | null; lastReadAt: string | null }
  audioChapters: Set<number>
}
export interface MockComment extends Comment { storyId: string }
export interface MockReview extends Review { storyId: string }
// daysAgo 0 is today (Vietnam time); turned into a date when mock state or the seed loads, so "today" is the day they run.
export interface MockDailyViews { storyId: string; daysAgo: number; views: number }

// Prototype data below is copied from docs/prototype/ban-mau-truyen.html (v: views, up: minutes since update, cr: days since created, tr: translated).
export const GENRE_NAMES = ['Tiên hiệp','Huyền huyễn','Kiếm hiệp','Ngôn tình','Đô thị','Học đường','Hành động','Phiêu lưu','Kỳ ảo','Kinh dị','Trinh thám','Hài hước','Đời thường']
const S: Proto[] = [
{id:'kiem-tam',t:'Kiếm Tâm Vấn Đạo',a:'Thanh Phong',type:'text',g:['Tiên hiệp','Hành động','Phiêu lưu'],st:'Đang ra',ch:500,v:1200000,f:'34k',audio:true,up:5,cr:400,cm:820,
 desc:'Một thiếu niên ở trấn nhỏ biên giới mang theo thanh kiếm cũ của người thầy đã khuất, bước lên con đường tu đạo đầy sóng gió. Giữa thế giới kẻ mạnh làm vua, hắn chọn giữ lấy một chữ "tâm".'},
{id:'long-vuong',t:'Long Vương Thức Tỉnh',a:'Mặc Vũ',type:'text',g:['Huyền huyễn'],st:'Đang ra',ch:540,v:860000,f:'21k',audio:true,up:120,cr:300,cm:410,tr:true,
 desc:'Huyết mạch rồng ngủ say ngàn năm bỗng thức tỉnh trong cơ thể một học sinh bình thường, kéo cậu vào cuộc chiến giữa các gia tộc cổ xưa.'},
{id:'hai-tac',t:'Hải Tặc Biển Sương',a:'Nhóm Sóng Bạc',type:'comic',g:['Phiêu lưu','Hài hước'],st:'Đang ra',ch:88,v:540000,f:'18k',up:60,cr:200,cm:300,
 desc:'Băng hải tặc nhỏ nhất vùng biển phía Nam lên đường tìm hòn đảo chỉ hiện ra trong sương mù, với một con tàu thủng và một thuyền trưởng mù đường.'},
{id:'hoc-vien',t:'Học Viện Tinh Linh',a:'Nhóm Mây Trắng',type:'comic',g:['Học đường','Kỳ ảo'],st:'Đang ra',ch:45,v:320000,f:'9k',up:180,cr:60,cm:150,
 desc:'Ngày đầu nhập học, cô bé không có tinh linh khế ước lại vô tình đánh thức tinh linh mạnh nhất học viện.'},
{id:'mua-ha',t:'Mùa Hạ Năm Ấy',a:'Lam An',type:'text',g:['Ngôn tình','Học đường'],st:'Hoàn thành',ch:120,v:2100000,f:'56k',audio:true,up:1440,cr:500,cm:1200,
 desc:'Mùa hè cuối cấp, hai người bạn thân cùng hứa sẽ thi chung một trường. Mười năm sau, lời hứa ấy vẫn còn dang dở.'},
{id:'thanh-pho',t:'Thành Phố Không Ngủ',a:'Bắc Hà',type:'text',g:['Đô thị','Trinh thám'],st:'Đang ra',ch:230,v:410000,f:'11k',up:240,cr:90,cm:95,
 desc:'Chuỗi vụ mất tích chỉ xảy ra vào lúc 3 giờ sáng. Một nữ phóng viên đêm phát hiện tất cả nạn nhân đều từng gọi cùng một số máy.'},
{id:'tho-san',t:'Thợ Săn Bóng Đêm',a:'Nhóm Hắc Ảnh',type:'comic',g:['Hành động','Kinh dị'],st:'Đang ra',ch:132,v:980000,f:'40k',up:30,cr:250,cm:640,tr:true,
 desc:'Khi mặt trời lặn, những sinh vật bóng tối thức dậy. Chỉ có hội thợ săn bí mật đứng giữa chúng và thành phố.'},
{id:'quan-tro',t:'Quán Trọ Cuối Đường',a:'Tiểu Mộc',type:'text',g:['Đời thường'],st:'Hoàn thành',ch:64,v:150000,f:'6k',audio:true,up:2880,cr:700,cm:60,
 desc:'Quán trọ nhỏ ở cuối con đường núi, nơi mỗi vị khách mang theo một câu chuyện và để lại một món ăn.'},
{id:'van-gioi',t:'Vạn Giới Thương Nhân',a:'Kim Tửu',type:'text',g:['Huyền huyễn','Hài hước'],st:'Đang ra',ch:880,v:700000,f:'15k',up:360,cr:450,cm:210,tr:true,
 desc:'Mở một tiệm tạp hóa có thể buôn bán với vạn giới, nhân vật chính đổi mì gói lấy đan dược và bắt đầu con đường làm giàu khó đỡ.'},
{id:'co-gai',t:'Cô Gái Đọc Sao',a:'Nhóm Ngân Hà',type:'comic',g:['Ngôn tình','Kỳ ảo'],st:'Hoàn thành',ch:60,v:1500000,f:'48k',up:4320,cr:380,cm:900,tr:true,
 desc:'Cô có thể đọc được vận mệnh qua những vì sao, trừ vận mệnh của chàng trai mới chuyển đến nhà bên.'},
{id:'hiep-khach',t:'Hiệp Khách Phương Nam',a:'Đông Sơn',type:'text',g:['Kiếm hiệp'],st:'Đang ra',ch:310,v:260000,f:'7k',audio:true,up:480,cr:30,cm:80,
 desc:'Giang hồ phương Nam loạn lạc, một kiếm khách vô danh dùng tre làm kiếm, đi qua chín châu để trả một món nợ ân tình.'},
{id:'robot-meo',t:'Robot Và Mèo',a:'Nhóm Bánh Quy',type:'comic',g:['Hài hước','Đời thường'],st:'Đang ra',ch:40,v:210000,f:'8k',up:720,cr:10,cm:120,
 desc:'Một robot dọn nhà vụng về và một con mèo khó tính sống chung dưới một mái nhà.'},
];
const W1: string[] = ['Huyết','Thiên','Ngọc','Phong','Lạc','Bạch','Hắc','Tinh','Vân','Mộng','Kim','Thanh'];
const W2: string[] = ['Kiếm Ca','Long Đế','Hồ Ly','Ký Sự','Chi Vương','Truyền Thuyết','Lữ Khách','Học Viện','Thần Y','Sát Thủ','Hoàng Hậu','Thám Tử'];
const AU: string[] = ['Lăng Vân','Hạ Vy','Tử Mặc','Nhóm Gió Bắc','Thiên Tằm','An Nhiên','Nhóm Trăng Khuyết','Mộc Lan','Cửu Nguyệt','Nhóm Hạt Dẻ'];
const DESC: Record<string, string> = {'Tiên hiệp':'Từ một đệ tử tạp dịch bị coi thường, hắn từng bước tu luyện, vượt qua thiên kiếp để tìm lại chân tướng thân thế.','Huyền huyễn':'Thế giới nơi linh lực quyết định tất cả, một kẻ không có linh căn lại sở hữu bí mật khiến các đại tông môn phải e dè.','Kiếm hiệp':'Ân oán giang hồ, một thanh kiếm, một lời thề và những cuộc gặp gỡ định mệnh trên đường phiêu bạt.','Ngôn tình':'Hai con người tưởng chừng không liên quan lại bị số phận buộc vào nhau qua một bản hợp đồng kỳ lạ.','Đô thị':'Giữa nhịp sống hối hả của thành phố, một người bình thường bất ngờ có được năng lực nhìn thấy tương lai trong 10 giây.','Học đường':'Năm học mới, lớp học cá biệt nhất trường đón một giáo viên chủ nhiệm còn cá biệt hơn.','Hành động':'Nhiệm vụ cuối cùng trước khi giải nghệ biến thành cuộc truy đuổi xuyên lục địa.','Phiêu lưu':'Tấm bản đồ cũ dẫn tới vùng đất chưa ai đặt chân, nơi mỗi bước đi đều có thể là bước cuối.','Kỳ ảo':'Cánh cửa trong tiệm sách cũ mở ra một thế giới nơi chữ viết có thể biến thành phép thuật.','Kinh dị':'Ngôi nhà giá rẻ bất ngờ, những tiếng gõ cửa lúc nửa đêm và bí mật dưới tầng hầm.','Trinh thám':'Một vụ án tưởng đã khép lại từ 20 năm trước bỗng xuất hiện manh mối mới.','Hài hước':'Chuỗi ngày dở khóc dở cười của một nhân vật chính xui xẻo nhất lịch sử.','Đời thường':'Những câu chuyện nhỏ, ấm áp về gia đình, bạn bè và những bữa cơm chiều.'};
for (let k = 0; k < 60; k++) {
  const a = k % 12, b = (7 * a + Math.floor(k / 12)) % 12, type: StoryType = k % 3 === 1 ? 'comic' : 'text'
  const g: string[] = []
  for (let j = 0; g.length < 1 + (k % 4); j++) { const x = GENRE_NAMES[(k * 3 + j * 5) % 13]; if (!g.includes(x)) g.push(x) }
  // k=59 is a deliberate duplicate of 'Mùa Hạ Năm Ấy' (newer, other uploader) for the admin duplicates list.
  S.push({ id: 'gen-' + k, t: k === 59 ? 'Mùa Hạ Năm Ấy' : W1[a] + ' ' + W2[b], a: AU[k % 10], type, g, st: k % 4 === 0 ? 'Hoàn thành' : 'Đang ra',
    ch: type === 'comic' ? 20 + (k * 37) % 180 : 30 + (k * 173) % 1500, v: 20000 + (k * 48271) % 900000, f: (k % 40 + 2) + 'k',
    audio: type === 'text' && k % 2 === 0, up: 3 + (k * 53) % 5000, cr: k === 59 ? 3 : 5 + (k * 29) % 900, cm: (k * 13) % 400, tr: k % 3 === 0, desc: DESC[g[0]] })
}
// 18+ stories (spec 2026-12-13-pwa-18). Appended after the 72 so every index-based seed value before them stays put, and a default
// viewer, who never sees 18+ stories, still gets exactly the 72 stories e2e counts. Same author as Thợ Săn Bóng Đêm: related-story tests.
S.push(
{id:'dem-trang',t:'Đêm Trắng Sài Gòn',a:'Hạ Lam',type:'text',g:['Ngôn tình','Đô thị'],st:'Đang ra',ch:48,v:95000,f:'3k',up:200,cr:40,cm:0,adult:true,
 desc:'Một nữ nhà báo và một luật sư gặp nhau trong những đêm Sài Gòn không ngủ, giữa những mối quan hệ không ai dám gọi tên.'},
{id:'huyet-nguyet',t:'Huyết Nguyệt Lâu',a:'Nhóm Hắc Ảnh',type:'comic',g:['Kinh dị','Hành động'],st:'Đang ra',ch:24,v:64000,f:'2k',up:900,cr:70,cm:0,adult:true,
 desc:'Tòa lầu chỉ mở cửa vào đêm trăng máu. Ai bước vào đều phải trả giá bằng thứ quý nhất của mình.'},
)

const SCN: Record<string, string> = {'Tiên hiệp':'peaks','Huyền huyễn':'galaxy','Kiếm hiệp':'snow','Ngôn tình':'sunset','Đô thị':'city','Học đường':'lake','Hành động':'city','Phiêu lưu':'sea','Kỳ ảo':'forest','Kinh dị':'blood','Trinh thám':'city','Hài hước':'desert','Đời thường':'lake'}
const PROG: Record<string, number> = {'kiem-tam':312,'tho-san':20,'van-gioi':455,'mua-ha':118,'hai-tac':60}
const LPROG: Record<string, number> = {'kiem-tam':305,'mua-ha':40,'long-vuong':12}
const LAST_READ: Record<string, number> = {'kiem-tam':120,'tho-san':15,'van-gioi':2880,'mua-ha':600,'hai-tac':45} // minutes since last read
const PICKS: [string, string][] = 
[['mua-ha','Văn mượt, cái kết khiến người đọc nhớ rất lâu.'],['tho-san','Nét vẽ đẹp, nhịp truyện nhanh, khó dừng.'],['quan-tro','Nhẹ nhàng, chữa lành sau một ngày mệt.'],['kiem-tam','Tiên hiệp đúng chất, nhân vật có chiều sâu.'],['co-gai','Màu sắc thơ mộng, cốt truyện ngọt ngào.'],['thanh-pho','Trinh thám đô thị nhiều cú lừa bất ngờ.']];
export const PICK_NOTES = Object.fromEntries(PICKS.map(([id, note]) => [id + '-id', note]))
const CT: string[] = ['Gió nổi','Trở về cố hương','Kiếm khai thiên môn','Đêm trăng','Lời hứa năm xưa','Bí cảnh','Hội ngộ','Cơn mưa đầu mùa','Bước ngoặt','Người lạ','Ngọn đèn','Thử thách','Kiếm khí'];
export const chapterTitle = (n: number) => CT[n % CT.length]
export const TXT: string[] = [
'Gió núi thổi qua rừng trúc, tiếng lá xào xạc như ai đó đang thì thầm. Trần Bình đứng lặng bên bờ suối, tay đặt lên chuôi kiếm đã cũ.',
'Hắn nhớ lời sư phụ năm ấy: kiếm không nằm ở tay, mà nằm ở lòng người cầm kiếm. Khi đó hắn chưa hiểu, chỉ biết gật đầu cho qua.',
'Mặt nước khẽ gợn, phản chiếu bóng trăng mờ nhạt. Phía xa, ánh đèn của trấn nhỏ đã tắt dần, chỉ còn tiếng chó sủa vọng lại.',
'"Ngươi vẫn còn đứng đó sao?" Một giọng nói vang lên sau lưng. Trần Bình không quay đầu lại, hắn đã nhận ra tiếng bước chân ấy từ lâu.',
'Lâm Nguyệt bước tới, đặt bên cạnh hắn một vò rượu nhỏ. "Mai là ngày lên đường. Đêm nay không ngủ, mai lấy sức đâu mà đi?"',
'Hắn cười nhạt, mở nắp vò rượu, mùi hương hoa quế lan ra trong không khí lạnh. "Ngủ không được. Cứ nhắm mắt là lại thấy ngọn núi ấy."',
'Hai người ngồi xuống tảng đá, không ai nói thêm lời nào. Trăng lên cao dần, và lần đầu tiên sau nhiều năm, thanh kiếm cũ khẽ rung lên trong vỏ.',
'Trần Bình nắm chặt chuôi kiếm. Hắn biết, con đường phía trước sẽ không dễ đi, nhưng lần này hắn sẽ không quay đầu.'
];

const at = (minAgo: number) => new Date(Date.parse(MOCK_NOW) - minAgo * 60000).toISOString()
const OWNED = new Set(['kiem-tam', 'hai-tac'])
const FOLLOWED = ['kiem-tam', 'hai-tac', 'tho-san', 'mua-ha']

const genreOf = (name: string): Genre => ({ slug: slugify(name), name })

const seenSlugs = new Set<string>()
const uniqueSlug = (title: string) => {
  const base = slugify(title)
  let slug = base
  for (let n = 2; seenSlugs.has(slug); n++) slug = `${base}-${n}`
  seenSlugs.add(slug)
  return slug
}

const stories: MockStory[] = S.map((p, i) => {
  const scene = SCN[p.g[0]] || 'peaks'
  const author = authorRefOf(p.a)
  return {
    id: p.id + '-id', protoId: p.id, slug: uniqueSlug(p.t), title: p.t, type: p.type,
    status: p.st === 'Hoàn thành' ? 'completed' : 'ongoing',
    coverUrl: `/mock/img/c-${scene}-${i % 2}.svg`, bannerUrl: `/mock/img/b-${scene}.svg`,
    author, genres: p.g.map(genreOf), chapterCount: p.ch, views: p.v, rating: 0, ratingCount: 0,
    followers: parseInt(p.f, 10) * 1000, hasAudio: !!p.audio, translated: !!p.tr,
    editorPick: PICKS.some(([id]) => id === p.id), adult: !!p.adult, summary: p.desc, description: p.desc,
    createdAt: at(p.cr * 1440), updatedAt: at(p.up), commentCount: p.cm,
    ownerId: OWNED.has(p.id) ? MOCK_USER_ID : null, moderation: 'approved', moderationNote: null,
    progress: { read: PROG[p.id] ?? null, listen: LPROG[p.id] ?? null, lastReadAt: p.id in LAST_READ ? at(LAST_READ[p.id]) : null },
    audioChapters: new Set(p.audio ? Array.from({ length: p.ch }, (_, n) => n + 1) : []),
  }
})
const byProto = (id: string) => stories.find((s) => s.protoId === id)!

const CM: { n: string; t: number; ch?: number; x: string; l: number; r: { n: string; t: number; x: string; l: number }[] }[] = [
{n:'Minh An',t:120,ch:312,x:'Chương này hay quá, đoạn cuối đọc mà nổi da gà. Chờ chương mới!',l:24,r:[{n:'Thu Hà',t:60,x:'Đồng ý, cảnh đánh nhau viết rất cuốn.',l:5}]},
{n:'Kiếm Khách',t:300,x:'Có ai biết truyện nào tương tự không, gợi ý mình với.',l:8,r:[]},
{n:'Lam Nhi',t:1440,x:'Truyện đáng đọc nhất năm nay. Nhân vật phát triển hợp lý, không bị buff vô lý.',l:56,r:[]},
{n:'Hoàng Long',t:2880,ch:298,x:'Mong có audio giọng nam.',l:3,r:[]},
];
const RU: string[] = ['Minh An','Thu Hà','Kiếm Khách','Lam Nhi','Hoàng Long','Bảo Ngọc','Tuấn Kiệt','Mai Chi','Đức Huy','Phương Linh'];
const RX: string[] = ['Chương mới đỉnh quá, hóng tiếp!','Nhân vật chính càng ngày càng ngầu.','Nét vẽ chương này đẹp xuất sắc.','Đọc một mạch tới 3 giờ sáng luôn…','Cái kết chương bất ngờ thật sự.','Mong tác giả ra chương đều hơn ạ.','Giọng đọc audio nghe rất cuốn.','Ai giải thích giùm đoạn cuối với?','Truyện chữa lành đúng nghĩa.','Plot twist không ngờ luôn!'];
const RSID: string[] = ['kiem-tam','tho-san','hai-tac','van-gioi','long-vuong','kiem-tam','mua-ha','thanh-pho','quan-tro','co-gai'];
const RECENT_MIN = [1, 3, 5, 8, 12, 20, 26, 40, 55, 70]

let cid = 0
const user = (name: string) => ({ id: name === 'Minh An' ? MOCK_USER_ID : 'u-' + slugify(name), name, avatarUrl: null })
const kiemTam = byProto('kiem-tam')
const comments: MockComment[] = [
  ...CM.map((c): MockComment => ({
    id: 'c' + ++cid, storyId: kiemTam.id, user: user(c.n), body: c.x, chapterN: c.ch ?? null, likes: c.l, likedByViewer: false, createdAt: at(c.t),
    replies: c.r.map((r) => ({ id: 'c' + ++cid, user: user(r.n), body: r.x, chapterN: null, likes: r.l, likedByViewer: false, createdAt: at(r.t), replies: [] })),
  })),
  // chapterN null = whole-story comment (prototype ch=0)
  ...RU.map((u, i): MockComment => {
    const s = byProto(RSID[i])
    return { id: 'c' + ++cid, storyId: s.id, user: user(u), body: RX[i], chapterN: i % 3 === 1 ? null : s.chapterCount - i, likes: 0, likedByViewer: false, createdAt: at(RECENT_MIN[i]), replies: [] }
  }),
]

// Reviewers leave out u1 (every role's viewer in mock mode) and Kiếm Khách (the e2e reader on the backend), so neither starts with a review.
const REVIEWERS = ['Thu Hà', 'Lam Nhi', 'Hoàng Long', 'Bảo Ngọc', 'Tuấn Kiệt', 'Mai Chi', 'Đức Huy', 'Phương Linh']
const RVX: string[] = ['Truyện hay, nhịp nhanh, đọc không dứt ra được.', '', 'Mở đầu hơi chậm nhưng càng về sau càng cuốn.', 'Nhân vật có chiều sâu, đáng đọc.', 'Văn mượt, cốt truyện chặt chẽ.', '', 'Đoạn giữa hơi lan man, phần cuối gỡ lại được.']
// Story i gets (i*5+4) % 7 reviews (0–6): some above and some below the 3 that "Đánh giá cao" needs, Kiếm Tâm (i = 0) gets 4.
// Times are distinct within a story, so newest-first has no ties for the two repos to break differently.
let rid = 0
const reviews: MockReview[] = stories.flatMap((s, i) => Array.from({ length: (i * 5 + 4) % 7 }, (_, j): MockReview => {
  const t = at(30 + ((i * 131) % 5000) + j * 1440)
  return { id: 'r' + ++rid, storyId: s.id, user: user(REVIEWERS[(i + j) % REVIEWERS.length]), stars: 5 - ((i * 3 + j * 2) % 4), body: RVX[(i + j * 3) % RVX.length], createdAt: t, updatedAt: t }
}))
for (const s of stories) {
  const mine = reviews.filter((r) => r.storyId === s.id)
  s.ratingCount = mine.length
  s.rating = mine.length ? mine.reduce((n, r) => n + r.stars, 0) / mine.length : 0
}

// Reads for the last 30 days. Three spotlights make the day, week and month leaders three different stories, none of them
// the all-time leader (Mùa Hạ Năm Ấy), so e2e can tell the four rankings apart; the gaps (thousands) outlast e2e's own reads.
// Other stories get 0–190 a day, and every third gets none, to show that unread stories still list, after the rest.
const SPOTLIGHT: Record<string, (daysAgo: number) => number> = {
  'robot-meo': (d) => (d === 0 ? 5000 : 0),
  'hiep-khach': (d) => (d >= 1 && d <= 6 ? 3000 : 0),
  'hoc-vien': (d) => (d >= 7 ? 2000 : 0),
}
const dailyViews: MockDailyViews[] = stories.flatMap((s, i) => Array.from({ length: 30 }, (_, d) => ({
  storyId: s.id, daysAgo: d, views: SPOTLIGHT[s.protoId]?.(d) ?? (i % 3 === 2 ? 0 : ((i * 7 + d * 13) % 20) * 10),
})).filter((r) => r.views > 0))

// Reports for the admin table: two on Hoàng Long's comment, one on a review by Đức Huy. None by or about the e2e accounts.
const reportedComment = comments.find((c) => c.user.name === 'Hoàng Long')!
const reportedReview = reviews.find((r) => r.user.name === 'Đức Huy')!
const commentReports: ReportRow[] = [
  { commentId: reportedComment.id, userId: 'u-lam-nhi', reason: 'Spam, lặp lại nhiều lần', createdAt: at(90) },
  { commentId: reportedComment.id, userId: 'u-mai-chi', reason: 'Không liên quan tới truyện', createdAt: at(45) },
]
const reviewReports: ReviewReportRow[] = [{ reviewId: reportedReview.id, userId: 'u-phuong-linh', reason: 'Nội dung xúc phạm tác giả', createdAt: at(30) }]

// The mute and the ban live in the mock state (mutes, bans), not on the seed row.
export type SeedUser = Omit<AdminUser, 'mutedUntil' | 'bannedAt'>
// Phương Linh moderates (the mod's dev login); turning a reader into the mod keeps every user count as it was.
const users: SeedUser[] = [
  // Author who owns no stories: exercises FORBIDDEN on other people's stories.
  { id: 'u-khac', name: 'Người Khác', email: 'nguoikhac@example.com', role: 'author', imageQuotaBytes: null, audioQuotaBytes: null },
  { id: MOCK_USER_ID, name: 'Minh An', email: 'minhan@example.com', role: 'author', imageQuotaBytes: null, audioQuotaBytes: null },
  ...RU.slice(1).map((n, i): SeedUser => ({ id: 'u-' + slugify(n), name: n, email: `${slugify(n)}@example.com`, role: i === 0 ? 'admin' : n === 'Phương Linh' ? 'mod' : 'reader', imageQuotaBytes: null, audioQuotaBytes: null })),
]

// One pending author application so the admin queue has something to show; e2e leaves it alone.
const authorApplications: ApplicationRow[] = [{
  id: 'a1', userId: 'u-bao-ngoc', penName: 'Ngọc Bảo', intro: 'Mình viết truyện ngắn đời thường đã hai năm, muốn đăng truyện dài ở đây.',
  sampleUrl: 'https://example.com/ngoc-bao', status: 'pending', note: null, createdAt: at(600), decidedAt: null, decidedBy: null,
}]

// One open copyright claim so the admin table has something to show; e2e leaves it alone.
const copyrightClaims: ClaimRow[] = [{
  id: 'k1', storyId: byProto('mua-ha').id, userId: 'u-duc-huy', name: 'Nguyễn Đức Huy', email: 'duchuy.lienhe@example.com',
  description: 'Truyện này là bản tôi viết và đăng trên blog cá nhân từ năm 2024. Tài khoản này đăng lại khi chưa xin phép.',
  evidenceUrl: 'https://example.com/blog/mua-ha', status: 'open', createdAt: at(300), decidedAt: null, decidedBy: null,
}]

// A few free tags so the story page, suggestions and the explore filter have something to show.
const STORY_TAGS: Record<string, string[]> = {
  'kiem-tam': ['Tu luyện', 'Kiếm hiệp', 'Nhiệt huyết'], 'hai-tac': ['Phiêu lưu', 'Hài hước'], 'mua-ha': ['Thanh xuân', 'Hài hước'], 'tho-san': ['Hệ thống', 'Nhiệt huyết'],
}
const storyTags = Object.entries(STORY_TAGS).map(([proto, names]) => ({ storyId: byProto(proto).id, tags: names.map(tagOf) }))

export const mockDb = {
  stories,
  storyTags,
  authorApplications,
  commentReports,
  reviewReports,
  copyrightClaims,
  genres: GENRE_NAMES.map(genreOf),
  comments,
  reviews,
  dailyViews,
  users,
  // story ids followed by the mock user u1
  followed: new Set(FOLLOWED.map((id) => byProto(id).id)),
  followedAt: at(3 * 1440),
}
