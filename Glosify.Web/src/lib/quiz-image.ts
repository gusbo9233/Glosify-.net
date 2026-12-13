export const imageTypes = 'image/png,image/jpeg'
export function imageIssue(image: Pick<File, 'size' | 'type'>) {
  if (image.size > 8 * 1024 * 1024) return 'Quiz.ImageSize'
  if (!image.size || !['image/png', 'image/jpeg', 'image/jpg'].includes(image.type.toLowerCase()))
    return 'Quiz.ImageType'
}
