// GST state and UT codes, the same rows as the india_states seed
// (u12_workspace_settings); tests/rls/workspace-settings.test.ts keeps the two
// in step. Here so the state picker and form messages need no database read.

export type IndiaState = {
  code: string
  name: string
  isUnionTerritory: boolean
  /** False for codes kept only so old GSTINs validate. */
  selectable: boolean
}

const state = (code: string, name: string, isUnionTerritory = false, selectable = true): IndiaState => ({
  code,
  name,
  isUnionTerritory,
  selectable,
})

export const INDIA_STATES: readonly IndiaState[] = [
  state("01", "Jammu and Kashmir", true),
  state("02", "Himachal Pradesh"),
  state("03", "Punjab"),
  state("04", "Chandigarh", true),
  state("05", "Uttarakhand"),
  state("06", "Haryana"),
  state("07", "Delhi", true),
  state("08", "Rajasthan"),
  state("09", "Uttar Pradesh"),
  state("10", "Bihar"),
  state("11", "Sikkim"),
  state("12", "Arunachal Pradesh"),
  state("13", "Nagaland"),
  state("14", "Manipur"),
  state("15", "Mizoram"),
  state("16", "Tripura"),
  state("17", "Meghalaya"),
  state("18", "Assam"),
  state("19", "West Bengal"),
  state("20", "Jharkhand"),
  state("21", "Odisha"),
  state("22", "Chhattisgarh"),
  state("23", "Madhya Pradesh"),
  state("24", "Gujarat"),
  state("25", "Daman and Diu (before 2020)", true, false),
  state("26", "Dadra and Nagar Haveli and Daman and Diu", true),
  state("27", "Maharashtra"),
  state("28", "Andhra Pradesh (before 2014)", false, false),
  state("29", "Karnataka"),
  state("30", "Goa"),
  state("31", "Lakshadweep", true),
  state("32", "Kerala"),
  state("33", "Tamil Nadu"),
  state("34", "Puducherry", true),
  state("35", "Andaman and Nicobar Islands", true),
  state("36", "Telangana"),
  state("37", "Andhra Pradesh"),
  state("38", "Ladakh", true),
  state("97", "Other Territory", true),
]

const BY_CODE = new Map(INDIA_STATES.map((s) => [s.code, s]))

export function stateByCode(code: string | null | undefined): IndiaState | undefined {
  return code ? BY_CODE.get(code) : undefined
}

/** For the picker: current states and UTs, by name. */
export function selectableStates(): IndiaState[] {
  return INDIA_STATES.filter((s) => s.selectable).sort((a, b) => a.name.localeCompare(b.name, "en-IN"))
}
