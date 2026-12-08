import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

const blank = { name: '', phone: '', email: '', password: '' };

export default function LoginPage() {
  const { token, role, login } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (token) return <Navigate to={role === 'agent' ? '/agent' : '/my-parcels'} replace />;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') {
        await api('/auth/register', { method: 'POST', body: form });
      }
      const data = await api('/auth/login', { method: 'POST', body: { email: form.email, password: form.password } });
      login(data.customer, data.token);
      navigate(data.customer.role === 'agent' ? '/agent' : '/my-parcels');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setError('');
  };

  return (
    <section className="narrow">
      <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
      <p className="muted">Book and track your parcels in one place.</p>

      <form className="form" onSubmit={onSubmit}>
        {mode === 'register' && (
          <>
            <label>
              Name
              <input name="name" value={form.name} onChange={onChange} required />
            </label>
            <label>
              Phone
              <input name="phone" value={form.phone} onChange={onChange} inputMode="tel" />
            </label>
          </>
        )}
        <label>
          Email
          <input name="email" type="email" value={form.email} onChange={onChange} required />
        </label>
        <label>
          Password
          <input name="password" type="password" value={form.password} onChange={onChange} minLength={6} required />
        </label>

        {error && <p className="msg msg-error" role="alert">{error}</p>}

        <button className="btn" disabled={submitting}>
          {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Register'}
        </button>
      </form>

      <p className="muted">
        {mode === 'login' ? 'New here?' : 'Already registered?'}{' '}
        <button type="button" className="link" onClick={switchMode}>
          {mode === 'login' ? 'Create an account' : 'Log in'}
        </button>
      </p>
    </section>
  );
}
