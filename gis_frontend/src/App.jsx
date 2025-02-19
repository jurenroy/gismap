import { BrowserRouter as Router, Route, Switch } from 'react-router-dom';
import AdminHomePage from './pages/Admin/AdminHomePage';
import AdminLoginPage from './pages/Authentication/AdminLoginPage';

export default function App() {
  return (
    <Router>
      <Switch>
        {/* Admin Dashboard Route */}
        <Route path="/admin/homepage" component={AdminHomePage} />
        {/* Admin Login Route */}
        <Route path="/admin/login" component={AdminLoginPage} />
        {/* Other routes can be added here */}
      </Switch>
    </Router>
  );
}