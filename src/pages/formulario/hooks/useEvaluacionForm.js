import { useEffect, useRef, useState } from 'react'
import { iniciarEvaluacion } from '@/services/evaluacionesService.js'
import {
  capitalizeJobTitle,
  capitalizeName,
  INITIAL_FORM_STATE,
  validateCandidateName,
  validateCvFile,
  validateJobFamily,
  validateJobTitle,
} from '../constants.js'

export function useEvaluacionForm(linkedOffer = null) {
  const [formData, setFormData] = useState(() => ({
    ...INITIAL_FORM_STATE,
    jobFamily: linkedOffer?.familiaCargo ?? INITIAL_FORM_STATE.jobFamily,
    jobTitle: linkedOffer?.cargo ?? INITIAL_FORM_STATE.jobTitle,
  }))
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [success, setSuccess] = useState(false)
  const [createdFolder, setCreatedFolder] = useState(null)
  const [rejectedFile, setRejectedFile] = useState(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    if (!linkedOffer) return
    setFormData((prev) => ({
      ...prev,
      jobFamily: linkedOffer.familiaCargo,
      jobTitle: linkedOffer.cargo,
    }))
  }, [linkedOffer])

  const clearFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (linkedOffer && (name === 'jobFamily' || name === 'jobTitle')) {
      return
    }

    const normalizedValue =
      name === 'candidateName'
        ? capitalizeName(value)
        : name === 'jobTitle'
          ? capitalizeJobTitle(value)
          : value

    setFormData((prev) => ({ ...prev, [name]: normalizedValue }))
  }

  const handleBlur = (e) => {
    setTouched((prev) => ({ ...prev, [e.target.name]: true }))
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (!file) return

    setTouched((prev) => ({ ...prev, cvFile: true }))

    if (validateCvFile(file)) {
      setFormData((prev) => ({ ...prev, cvFile: null }))
      clearFileInput()
      setMessage(null)
      setRejectedFile(file)
      return
    }

    setRejectedFile(null)
    setFormData((prev) => ({ ...prev, cvFile: file }))
  }

  const fieldErrors = {
    candidateName: validateCandidateName(formData.candidateName),
    jobFamily: validateJobFamily(formData.jobFamily),
    jobTitle: validateJobTitle(formData.jobTitle),
    cvFile: validateCvFile(formData.cvFile ?? rejectedFile),
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitted(true)
    setMessage(null)

    if (Object.values(fieldErrors).some(Boolean)) {
      return
    }

    setLoading(true)

    try {
      const result = await iniciarEvaluacion({
        ...formData,
        ofertaId: linkedOffer?.id ?? null,
      })

      setCreatedFolder(result ?? null)
      setSuccess(true)
      setFormData({
        ...INITIAL_FORM_STATE,
        jobFamily: linkedOffer?.familiaCargo ?? INITIAL_FORM_STATE.jobFamily,
        jobTitle: linkedOffer?.cargo ?? INITIAL_FORM_STATE.jobTitle,
      })
      setRejectedFile(null)
      setTouched({})
      setSubmitted(false)
      clearFileInput()
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message || 'Ocurrió un error al enviar la evaluación. Intenta nuevamente.',
      })
    } finally {
      setLoading(false)
    }
  }

  const showError = (field) => (touched[field] || submitted ? fieldErrors[field] : '')

  return {
    formData,
    loading,
    message,
    success,
    createdFolder,
    fileInputRef,
    handleInputChange,
    handleBlur,
    handleFileChange,
    handleSubmit,
    closeSuccess: () => {
      setSuccess(false)
      setCreatedFolder(null)
    },
    validationErrors: {
      candidateName: showError('candidateName'),
      jobFamily: showError('jobFamily'),
      jobTitle: showError('jobTitle'),
      cvFile: showError('cvFile'),
    },
  }
}
