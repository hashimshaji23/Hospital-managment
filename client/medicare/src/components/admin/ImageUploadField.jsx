import React, { useEffect, useRef, useState } from 'react'
import { UploadCloud, X, Image as ImageIcon } from 'lucide-react'

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"]
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

const ImageUploadField = ({
  label = "Photo",
  initialPreview = null,
  shape = "circle", // "circle" | "rounded"
  onChange,
  helperText = "JPG, PNG, or WebP up to 5 MB",
}) => {
  const inputRef = useRef(null)
  const objectUrlRef = useRef(null)
  const [preview, setPreview] = useState(initialPreview)
  const [fileName, setFileName] = useState("")
  const [dragOver, setDragOver] = useState(false)
  const [fileError, setFileError] = useState("")

  useEffect(() => {
    setPreview(initialPreview)
    setFileName("")
  }, [initialPreview])

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current)
      }
    }
  }, [])

  const applyFile = (file) => {
    setFileError("")
    if (!file) return

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Please select a JPG, PNG, or WebP image.")
      return
    }
    if (file.size > MAX_SIZE_BYTES) {
      setFileError("Image must be 5 MB or smaller.")
      return
    }

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
    }
    const url = URL.createObjectURL(file)
    objectUrlRef.current = url
    setPreview(url)
    setFileName(`${file.name} (${(file.size / 1024).toFixed(0)} KB)`)
    onChange(file)
  }

  const handleFileChange = (e) => {
    applyFile(e.target.files?.[0])
    e.target.value = ""
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragOver(false)
    applyFile(e.dataTransfer.files?.[0])
  }

  const handleReset = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current)
      objectUrlRef.current = null
    }
    setPreview(initialPreview)
    setFileName("")
    setFileError("")
    onChange(null)
  }

  const previewClass = shape === "circle" ? "rounded-full" : "rounded-2xl"

  return (
    <div>
      <label className="text-sm font-semibold text-gray-800 mb-2 block">{label}</label>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl border-2 border-dashed transition ${
          dragOver
            ? "border-emerald-500 bg-emerald-50"
            : "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300"
        }`}
      >
        <div
          className={`w-24 h-24 ${previewClass} bg-white border border-emerald-100 shadow-xs flex items-center justify-center overflow-hidden shrink-0`}
        >
          {preview ? (
            <img src={preview} alt="Preview" className="w-full h-full object-cover" />
          ) : (
            <ImageIcon className="w-8 h-8 text-emerald-300" />
          )}
        </div>

        <div className="flex-1 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-700 transition cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              {preview ? "Change Image" : "Upload Image"}
            </button>

            {fileName && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-full border border-gray-200 bg-white text-gray-600 text-xs font-semibold hover:bg-gray-50 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Undo
              </button>
            )}
          </div>

          <p className="text-xs text-gray-500 mt-2">
            {fileName ? (
              <span className="text-emerald-700 font-medium">Selected: {fileName}</span>
            ) : (
              <>Drag and drop here, or browse. {helperText}</>
            )}
          </p>

          {fileError && (
            <p className="text-xs text-rose-600 font-medium mt-1.5">{fileError}</p>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  )
}

export default ImageUploadField
