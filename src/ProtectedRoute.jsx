import {Navigate} from "react-router-dom";

export default function ProtectedRoute({children}){
  if(!localStorage.getItem("usuarioNombre")){
    return <Navigate to="/" replace/>;
  }
  return children;
}