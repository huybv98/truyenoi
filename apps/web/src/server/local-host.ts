// WHATWG URL keeps IPv6 brackets in hostname; the bare form is accepted too.
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1']
export const isLocalUrl = (url: string) => LOCAL_HOSTS.includes(new URL(url).hostname)
