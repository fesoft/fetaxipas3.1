import { defineStore } from 'pinia'
import { clone } from '@/modules/utils'
import { baseCrudStore } from '@/modules/baseCrudStore'

export const usePassageiroStore = defineStore('passageiro', clone(baseCrudStore))
