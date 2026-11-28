"use client"

import { useRef, useState } from "react"
import { XIcon } from "lucide-react"
import {
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { MIN_QUERY_MESSAGE, QUERY_PATTERN } from "@/lib/catalog/refine"

export function SearchInput({
  id,
  defaultValue,
  placeholder = "Novalgina",
}: {
  id: string
  defaultValue: string
  placeholder?: string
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
        // The browser holds the submit back, so nothing is searched.
        pattern={QUERY_PATTERN}
        placeholder={placeholder}
        ref={inputRef}
        title={MIN_QUERY_MESSAGE}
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
