import { useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api";

export default function ActivateAccountPage() {
  const { uid, token } = useParams();
  const navigate = useNavigate();

  useEffect(() => {
    const activateAccount = async () => {
      try {
        await api.post("/auth/users/activation/", { uid, token });
        console.log("Account activated successfully.");
        navigate("/user/login"); // Redirect to login after activation
      } catch (error) {
        console.error("Activation failed:", error.response?.data);
      }
    };

    activateAccount();
  }, [uid, token, navigate]);

  return (
    <div className="flex items-center justify-center h-screen">
      <h2 className="text-lg font-semibold">Activating account...</h2>
    </div>
  );
}
