import { Routes, Route } from 'react-router-dom'
import React from 'react'
import Home from './pages/home.jsx'
import Admin_login from './pages/admin_login'
import Faculty_login from './pages/faculty_login'
import Student_login from './pages/student_login'
import Admin_interface from './pages/admin_interface'
import Resetpassword from './pages/resetpassword'
import Verifyaccount from './pages/verifyaccount'
import Faculty_interface from './pages/faculty_interface'
import Student_interface from './pages/student_interface'
import UserManagement from './pages/user_management.jsx'
import ProfileInformation from './pages/profileinfo.jsx'
import AccountSettings from './pages/Accountsettings.jsx'
import ImportExport from './pages/importexport.jsx'
import DataManagement from './pages/Datamanagement.jsx'
import ToDoList from './pages/ToDoList.jsx'
import SolverSettings from './pages/solver_settings.jsx'
import GenerateTimetable from './pages/generatetimetable.jsx'

const App = () => {
  return (
    <div>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin-login" element={<Admin_login/>} />
        <Route path="/faculty-login" element={<Faculty_login/>} />
        <Route path="/student-login" element={<Student_login/>} />
        <Route path="/resetpassword" element={<Resetpassword/>} />
        <Route path="/verifyaccount" element={<Verifyaccount/>} />
        <Route path="/admin-interface" element={<Admin_interface/>} />
        <Route path="/faculty-interface" element={<Faculty_interface/>} />
        <Route path="/student-interface" element={<Student_interface/>} />
        <Route path="/admin/datamanagement" element={<DataManagement/>} />
        <Route path="/admin/generate" element={<GenerateTimetable/>} />
        <Route path="/admin/users" element={<UserManagement/>} />
        <Route path="/admin/profile" element={<ProfileInformation/>} />
        <Route path="/admin/account" element={<AccountSettings/>} />
        <Route path="/admin/io" element={<ImportExport/>} />
        <Route path="/admin/todolist" element={<ToDoList/>} />
        <Route path="/admin/solver" element={<SolverSettings/>} />
      </Routes>
    </div>
  )
}

export default App