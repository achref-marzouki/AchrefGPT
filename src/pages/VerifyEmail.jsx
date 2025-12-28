import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, sendEmailVerification } from '../firebase';
import './VerifyEmail.css';

function VerifyEmail() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (auth.currentUser) {
      setEmail(auth.currentUser.email);
      if (auth.currentUser.emailVerified) {
        navigate('/chat');
      }
    } else {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendVerification = async () => {
    try {
      setLoading(true);
      setError('');
      await sendEmailVerification(auth.currentUser);
      setSent(true);
      setCountdown(60);
    } catch (err) {
      setError(err.message || 'Failed to send verification email');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerification = async () => {
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        navigate('/chat');
      } else {
        setError('Email not verified yet. Please check your inbox.');
      }
    } catch {
      setError('Error checking verification status');
    }
  };

  return (
    <div className="verify-page">
      <div className="verify-box">
        <div className="verify-icon">📧</div>
        <h1>Verify Your Email</h1>
        <p className="verify-subtitle">
          We've sent a verification link to:
        </p>
        <p className="verify-email">{email}</p>
        
        {error && <div className="verify-error">{error}</div>}
        
        {sent ? (
          <div className="verify-success">
            <p>✅ Verification email sent! Please check your inbox.</p>
            <p className="verify-hint">
              Didn't receive the email? Check spam folder or request a new link.
            </p>
          </div>
        ) : (
          <div className="verify-info">
            <p>Please verify your email to access all features.</p>
          </div>
        )}

        <div className="verify-actions">
          <button
            className="verify-btn primary"
            onClick={handleSendVerification}
            disabled={loading || countdown > 0}
          >
            {loading ? 'Sending...' : 
             countdown > 0 ? `Resend in ${countdown}s` : 
             sent ? 'Resend Email' : 'Send Verification Email'}
          </button>
          
          <button
            className="verify-btn secondary"
            onClick={handleCheckVerification}
          >
            ✅ I've Verified My Email
          </button>
          
          <button
            className="verify-btn outline"
            onClick={() => navigate('/chat')}
          >
            Continue Anyway (Limited Access)
          </button>
        </div>

        <div className="verify-footer">
          <p>Need help? The verification link expires in 24 hours.</p>
        </div>
      </div>
    </div>
  );
}

export default VerifyEmail;