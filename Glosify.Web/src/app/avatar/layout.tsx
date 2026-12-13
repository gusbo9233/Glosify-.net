import '@engines/styles/avatar.css'
// A separate root gives Speaking its own microphone policy, and reliably
// unloads the audio graph, session and WebGL scene when navigating away.
export { default, metadata } from '@/components/document-layout'
