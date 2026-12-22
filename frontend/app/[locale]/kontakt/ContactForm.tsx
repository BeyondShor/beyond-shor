'use client';

import { useActionState, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { submitContact, type FormState } from './actions';

const INITIAL: FormState = { status: 'idle' };

interface Props {
  captchaQuestion: string;
  captchaToken: string;
  loadedAt: number;   // ms, when the server rendered the form — for the timing check
  locale: string;
}

export default function ContactForm({ captchaQuestion, captchaToken, loadedAt, locale }: Props) {
  const t = useTranslations('contact');
  const formRef = useRef<HTMLFormElement>(null);

  const [name,          setName]          = useState('');
  const [email,         setEmail]         = useState('');
  const [subject,       setSubject]       = useState('');
  const [message,       setMessage]       = useState('');
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [dsgvo,         setDsgvo]         = useState(false);

  // Clear the form as part of the submission itself once it went through
  const [state, action, pending] = useActionState(async (prev: FormState, formData: FormData) => {
    const next = await submitContact(prev, formData);
    if (next.status === 'success') {
      formRef.current?.reset();
      setName(''); setEmail(''); setSubject(''); setMessage('');
      setCaptchaAnswer(''); setDsgvo(false);
    }
    return next;
  }, INITIAL);

  const canSubmit =
    name.trim().length          > 0 &&
    email.includes('@')              &&
    subject.trim().length       > 0 &&
    message.trim().length       > 0 &&
    captchaAnswer.trim().length > 0 &&
    dsgvo;

  const fe = state.fieldErrors ?? {};

  return (
    <form ref={formRef} action={action} noValidate className="space-y-6">
      {/* Honeypot */}
      <div
        className="absolute -left-[9999px] -top-[9999px] w-0 h-0 overflow-hidden"
        aria-hidden="true"
      >
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <input type="hidden" name="_t" defaultValue={loadedAt} />
      <input type="hidden" name="_c" value={captchaToken} readOnly />
      <input type="hidden" name="_locale" value={locale} />

      {/* Name */}
      <div>
        <label htmlFor="cf-name" className="mb-1.5 block font-bold">
          {t('fieldName')} *
        </label>
        <input
          id="cf-name"
          name="name"
          type="text"
          required
          autoComplete="name"
          placeholder={t('placeholderName')}
          value={name}
          onChange={e => setName(e.target.value)}
          className={inputCls(!!fe.name)}
        />
        {fe.name && <p className="mt-1.5 font-medium text-vult">{fe.name}</p>}
      </div>

      {/* E-Mail */}
      <div>
        <label htmlFor="cf-email" className="mb-1.5 block font-bold">
          {t('fieldEmail')} *
        </label>
        <input
          id="cf-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder={t('placeholderEmail')}
          value={email}
          onChange={e => setEmail(e.target.value)}
          className={inputCls(!!fe.email)}
        />
        {fe.email && <p className="mt-1.5 font-medium text-vult">{fe.email}</p>}
      </div>

      {/* Subject */}
      <div>
        <label htmlFor="cf-subject" className="mb-1.5 block font-bold">
          {t('fieldSubject')} *
        </label>
        <input
          id="cf-subject"
          name="subject"
          type="text"
          required
          placeholder={t('placeholderSubject')}
          value={subject}
          onChange={e => setSubject(e.target.value)}
          className={inputCls(!!fe.subject)}
        />
        {fe.subject && <p className="mt-1.5 font-medium text-vult">{fe.subject}</p>}
      </div>

      {/* Message */}
      <div>
        <label htmlFor="cf-message" className="mb-1.5 block font-bold">
          {t('fieldMessage')} *
        </label>
        <textarea
          id="cf-message"
          name="message"
          required
          rows={6}
          placeholder={t('placeholderMessage')}
          value={message}
          onChange={e => setMessage(e.target.value)}
          className={`${inputCls(!!fe.message)} resize-y`}
        />
        {fe.message && <p className="mt-1.5 font-medium text-vult">{fe.message}</p>}
      </div>

      {/* Math CAPTCHA */}
      <div>
        <label htmlFor="cf-captcha" className="mb-1.5 block font-bold">
          {t('fieldCaptcha')}: {captchaQuestion} ={' '}
          ?&nbsp;*
        </label>
        <input
          id="cf-captcha"
          name="_a"
          type="text"
          inputMode="numeric"
          required
          autoComplete="off"
          placeholder={t('placeholderCaptcha')}
          value={captchaAnswer}
          onChange={e => setCaptchaAnswer(e.target.value)}
          className={inputCls(!!fe.captcha)}
        />
        {fe.captcha
          ? <p className="mt-1.5 font-medium text-vult">{fe.captcha}</p>
          : <p className="note mt-1.5">{t('captchaHint')}</p>
        }
      </div>

      {/* DSGVO */}
      <div>
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            name="dsgvo"
            required
            checked={dsgvo}
            onChange={e => setDsgvo(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-ink"
          />
          <span>
            {t('dsgvoPrefix')}{' '}
            <Link href={{ pathname: '/datenschutz' }} className="link">
              {t('dsgvoLink')}
            </Link>{' '}
            {t('dsgvoSuffix')}{' '}
            *
          </span>
        </label>
        {fe.dsgvo && <p className="mt-1.5 font-medium text-vult ml-7">{fe.dsgvo}</p>}
      </div>

      {/* Global error */}
      {state.status === 'error' && !Object.keys(fe).length && (
        <div role="alert" className="border-2 border-vult px-4 py-3 font-medium text-vult">
          {state.message}
        </div>
      )}

      {/* Field summary error */}
      {state.status === 'error' && Object.keys(fe).length > 0 && (
        <div role="alert" className="border-2 border-vult px-4 py-3 font-medium text-vult">
          {t('errorFieldsSummary')}
        </div>
      )}

      {/* Success */}
      {state.status === 'success' && (
        <div role="status" className="bg-pan px-4 py-3 font-medium">
          {state.message}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={pending || !canSubmit}
        className="btn"
      >
        {pending ? t('submitting') : t('submitButton')}
      </button>

      <p className="note">
        {t('requiredNote')}
      </p>
    </form>
  );
}

function inputCls(hasError: boolean): string {
  return `min-h-12 w-full border-2 bg-bg-base px-3.5 py-2.5 text-ink placeholder:text-mut ${hasError ? 'border-vult' : 'border-ink'}`;
}
