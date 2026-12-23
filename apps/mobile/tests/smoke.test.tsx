import { renderRouter, screen } from 'expo-router/testing-library'

it('mở app thấy tên app và thời gian tính bằng gói dùng chung', async () => {
  await renderRouter('./app')
  expect(screen.getByText('Truyện Ơi')).toBeOnTheScreen()
  expect(screen.getByText('5 phút trước')).toBeOnTheScreen()
})
