"use client"

import { useRef, useState } from "react"
import { XIcon } from "lucide-react"
import {
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

export function SearchInput({
  id,
  defaultValue,
}: {
  id: string
  defaultValue: string
}) {
  const [value, setValue] = useState(defaultValue)
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <InputGroupInput
        autoComplete="off"
        className="[&::-webkit-search-cancel-button]:hidden"
        id={id}
        name="q"
        onChange={(event) => setValue(event.target.value)}
        placeholder="Ex.: novalgina, fralda Pampers, dipirona…"
        ref={inputRef}
        type="search"
        value={value}
      />
      {value ? (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            aria-label="Limpar busca"
            onClick={() => {
              setValue("")
              inputRef.current?.focus()
            }}
            size="icon-xs"
            type="button"
            variant="ghost"
          >
            <XIcon />
          </InputGroupButton>
        </InputGroupAddon>
      ) : null}
    </>
  )
}
