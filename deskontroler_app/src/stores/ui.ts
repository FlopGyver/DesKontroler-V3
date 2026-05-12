import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useUiStore = defineStore('ui', () => {
  const homeEditMode = ref(false)
  function toggleHomeEdit() { homeEditMode.value = !homeEditMode.value }

  const gridEditMode = ref(false)
  function toggleGridEdit() { gridEditMode.value = !gridEditMode.value }
  function resetGridEdit()  { gridEditMode.value = false }

  return { homeEditMode, toggleHomeEdit, gridEditMode, toggleGridEdit, resetGridEdit }
})
