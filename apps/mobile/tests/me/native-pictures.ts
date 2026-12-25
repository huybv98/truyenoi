// What the phone does for a picture, read from the source of expo-image-picker 58.0.10, expo-image-manipulator 58.0.16 and
// expo-file-system 58.0.18: the picker copies the picture into the cache of the app, the image tools write each file they make
// beside it, and neither ever takes one away. The image tools turn a photo upright first and then make it fit the bounds they
// are given: the whole picture at its own ratio, never larger than it was.

export const CACHE = 'file:///data/cache'
/** `turned`: the camera lay on its side, so width and height are those of the file and the upright picture has them the other way round. */
interface Size { width: number; height: number; turned?: boolean }
interface Bounds { maxWidth?: number; maxHeight?: number }
/** Where a picture was cut and what size it was made, for the test to compare. */
interface Made extends Size { cut?: { originX: number; originY: number; width: number; height: number }; quality?: number }

export const phone = {
  /** What the person does in the picker: takes a picture of this size, closes it (null), or it fails. */
  choice: null as Size | null | Error,
  files: new Map<string, Size>(),
  /** Bytes of a file of this quality. */
  weight: (() => 20_000) as (quality: number) => number,
  /** The image tools take this long. */
  slow: null as Promise<void> | null,
  /** The options that the picker was opened with. */
  opened: [] as object[],
  /** The size at which each picture was held in memory. */
  decoded: [] as Size[],
  /** Pictures in memory that nobody has released. */
  held: 0,
  /** There is no memory for one more picture. */
  full: false,
  /** A folder that the phone cannot delete. */
  stuck: '',
}
export function resetPictures(): void {
  Object.assign(phone, { choice: null, files: new Map(), weight: () => 20_000, slow: null, opened: [], decoded: [], held: 0, full: false, stuck: '' })
}

const write = (folder: string, size: Size, ending: string): string => {
  const uri = `${CACHE}/${folder}/${phone.files.size + 1}.${ending}`
  phone.files.set(uri, size)
  return uri
}

export const imagePicker = {
  launchImageLibraryAsync: async (options: object) => {
    phone.opened.push(options)
    if (phone.choice instanceof Error) throw phone.choice
    if (!phone.choice) return { canceled: true, assets: null }
    return { canceled: false, assets: [{ uri: write('ImagePicker', phone.choice, 'jpeg'), ...phone.choice }] }
  },
}

type Ref = Made & { release(): void; saveAsync(options: { format?: string; compress?: number; base64?: boolean }): Promise<object> }
const ref = (made: Made): Ref => ({
  ...made,
  release: () => { phone.held-- },
  async saveAsync({ format = 'jpeg', compress = 1, base64 }) {
    const { width, height } = made
    const uri = write('ImageManipulator', { width, height }, format)
    // The file says what it is, and is as heavy as the test wants.
    const file = JSON.stringify({ format, ...made, quality: compress }).padEnd(phone.weight(compress))
    return { uri, width, height, base64: base64 ? btoa(file) : undefined }
  },
})
/** The file as it comes into memory. */
function decode({ width, height, turned }: Size, { maxWidth = Infinity, maxHeight = Infinity }: Bounds): Made {
  const [w, h] = turned ? [height, width] : [width, height]
  const scale = Math.min(1, maxWidth / w, maxHeight / h)
  const made = { width: Math.round(w * scale), height: Math.round(h * scale) }
  phone.decoded.push(made)
  return made
}
/** What a file made here says of itself. */
export const read = (bytes: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(bytes))

export const imageManipulator = {
  SaveFormat: { JPEG: 'jpeg', PNG: 'png', WEBP: 'webp' },
  ImageManipulator: {
    manipulate(source: string | Ref, bounds: Bounds = {}) {
      const file = typeof source === 'string' ? phone.files.get(source) : undefined
      let made: Made | undefined = typeof source === 'string' ? file && decode(file, bounds) : source
      const context = {
        crop(cut: NonNullable<Made['cut']>) {
          if (made) made = { width: cut.width, height: cut.height, cut }
          return context
        },
        resize({ width, height }: Size) {
          if (made) made = { ...made, width, height }
          return context
        },
        async renderAsync() {
          await phone.slow
          if (!made) throw new Error('Could not load the image')
          if (phone.full && phone.held > 0) throw new Error('Out of memory')
          phone.held++
          return ref(made)
        },
      }
      return context
    },
  },
}

export const fileSystem = {
  Paths: { cache: CACHE },
  Directory: class {
    uri: string
    constructor(...parts: string[]) { this.uri = parts.join('/') }
    get exists() { return [...phone.files.keys()].some((file) => file.startsWith(`${this.uri}/`)) }
    delete() {
      if (!this.exists) throw new Error('The folder does not exist')
      if (this.uri === `${CACHE}/${phone.stuck}`) throw new Error('The folder cannot be deleted')
      for (const file of phone.files.keys()) if (file.startsWith(`${this.uri}/`)) phone.files.delete(file)
    }
  },
}
