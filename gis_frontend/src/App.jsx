import { RouterProvider } from 'react-router-dom';
import { MapTemplateProvider } from './context/MapTemplateContext';
import { PermissionProvider } from './context/PermissionContext';
import { CartProvider } from './pages/Guest/GuestHomepage';
import router from './router';

export default function App() {
  return (
    <CartProvider>
      <PermissionProvider>
        <MapTemplateProvider>
          <RouterProvider router={router} />
        </MapTemplateProvider>
      </PermissionProvider>
    </CartProvider>
  );
}