import { Directory, Paths } from 'expo-file-system'
import { Image } from 'expo-image'
import { onSignOut } from '@/api/auth'

// Where expo-image-picker and expo-image-manipulator put the copies that they make in the cache of the app. They leave them there.
const FOLDERS = ['ImagePicker', 'ImageManipulator']

// The pictures that a person chose, and those that were loaded for them: faces, and the covers of what they read.
onSignOut(() => {
  Image.clearMemoryCache().catch(() => {})
  Image.clearDiskCache().catch(() => {})
  for (const name of FOLDERS) {
    const folder = new Directory(Paths.cache, name)
    if (folder.exists) folder.delete()
  }
})
