import { BrowserRouter } from "react-router-dom";
import AppRoutes from "./routes/AppRoutes";
import { AuthProvider } from "./contexts/AuthContext";
import DocumentTitle from "./layout/DocumentTitle";
const App = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <DocumentTitle />
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
