export default function ActivationPending() {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <h1 className="text-2xl font-bold text-[#213555]">Check Your Email</h1>
        <p className="text-gray-600">We've sent you an activation link. Click the link in your email to activate your account.</p>
        <a href="/user/login" className="mt-4 text-[#213555] font-semibold">Go to Login</a>
      </div>
    );
  }
  