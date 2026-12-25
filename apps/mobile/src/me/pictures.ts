import { Directory, Paths } from 'expo-file-system'
import { Image } from 'expo-image'
import { onSignOut } from '@/api/auth'

// Where expo-image-picker and expo-image-manipulator put the copies that they make in the cache of the app. They leave them there.
const FOLDERS = ['ImagePicker', 'ImageManipulator']

/** Deletes the pictures that a person chose. Also for the start of the app: one that was still being made when the session ended is written after that. */
export function deleteChosenPictures(): void {
  for (const name of FOLDERS) {
    try {
      const folder = new Directory(Paths.cache, name)
      if (folder.exists) folder.delete()
    } catch { /* the next start tries again */ }
  }
}

// With them go those that were loaded for the person: faces, and the covers of what they read.
onSignOut(() => {
  Image.clearMemoryCache().catch(() => {})
  Image.clearDiskCache().catch(() => {})
  deleteChosenPictures()
})
