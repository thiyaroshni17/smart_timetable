// src/context/appcontext.jsx
import React, { createContext, useEffect, useState } from 'react';
import axios from 'axios';

export const AppContent = createContext();

export const AppContextProvider = (props) => {
  axios.defaults.withCredentials = true;

  const backendurl = import.meta.env.VITE_BACKEND_URL;
  const [isloggedin, setisloggedin] = useState(false);
  const [userdata, setuserdata] = useState(null);

  const getuserdata = async () => {
    try {
      const res = await axios.get(backendurl + '/getuserdata');
      const data = res?.data;
      if (data?.success) {
        setuserdata(data);
      } else {
        console.log(data?.message || 'getuserdata: no success flag');
      }
    } catch (e) {
      console.log('getuserdata error:', e?.message || e);
    }
  };

  const isauthenticated = async () => {
    axios.defaults.withCredentials = true;
    try {
      const res = await axios.get(backendurl + '/isauth');
      const data = res?.data;
      if (data?.success || data?.islogged) {
        setisloggedin(true);
        await getuserdata();
      } else {
        setisloggedin(false);
      }
    } catch (e) {
      console.log('isauthenticated error:', e?.message || e);
      setisloggedin(false);
    }
  };

  useEffect(() => {
    isauthenticated();
  }, []);

  const value = {
    backendurl,
    isloggedin,
    setisloggedin,
    userdata,
    setuserdata,
    getuserdata,
    isauthenticated,
  };

  return (
    <AppContent.Provider value={value}>
      {props.children}
    </AppContent.Provider>
  );
};
