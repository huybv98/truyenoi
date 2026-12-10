import { norm, slugify } from '@/lib/text'

it('norm bỏ dấu', () => { expect(norm('  KIẾM   Tâm ')).toBe('kiem tam'); expect(norm('Đế Vương')).toBe('de vuong') })
it('slugify', () => { expect(slugify('Kiếm Tâm Vấn Đạo')).toBe('kiem-tam-van-dao') })
