/* eslint-disable react-refresh/only-export-components */

import {createContext, useContext, useEffect, useState} from 'react';
import { authService } from '../services/auth';
import { StatusLoading } from '../components/ui/FetchStatus';
import { tokenManager } from '../services/tokenManager';

const AuthContext = createContext();

export const AuthProvider = ({children})=>{
    const [accessToken, setAccessToken] = useState(null);
    const [loading, setLoading] = useState(true);
    // const [error, setError] = useState(null);
    const [adminInfo, setAdminInfo]= useState(null);

    // Hàm gọi cấp accessToken
    const getToken = async () =>{
        const response = await authService.refreshToken();
        tokenManager.setOneSide(response.access_token);
        setAccessToken(response.access_token);
    }

    const getAdmin = async()=>{
        const response = await authService.getMe();
        setAdminInfo(response.data);
    }

    useEffect(()=>{
        let isMounted = true;
        console.log("Auth context:  useEffect Start");
        const fetchData = async () =>{
            // Chạy fetch token, nếu có lỗi thì bỏ qua để cho Protected xử lý điều hướng sau cho
            try {
                if(isMounted){
                    await getToken();
                    console.log("Auth context: Calling get refresh token!");
                }
            } catch (err) {
                // Bỏ qua lỗi 401 - Bên Protected sẽ xử lý thêm sau
                if(isMounted && err.response?.status !== 401){
                    console.error("Lỗi: "+ err.message);
                    // setError(err.message);
                }
            }
            // Chạy fetch getMe, nếu lỗi thì chỉ dạng error, chưa cần set full màn với statusError
            try{
                if(isMounted){
                    await getAdmin();
                    console.log("Auth context: Calling get current admin!");
                }
            }catch(err){
                console.error("Lỗi [thông tin admin hiện tại]: "+ err.message);
            }
            finally{
                setLoading(false);
            }
        }

        fetchData();

        // Đăng ký các function bên tokenManger
        tokenManager.subcribe(setAccessToken);

        return ()=>{
            isMounted = false;
            // Khi components bị unmount (không được tải lên) thì hủy sub bên tokenManger
            tokenManager.unSubcribe(setAccessToken);
            console.log("Auth context: Clean up useEffect!");

        }
    },[]);

    const clearToken = () =>{
        tokenManager.clear();
        setAccessToken(null);
    }

    async function login(newToken, currentAdmin){
        // Lưu access token bên manager sau đó cập nhật state rồi gọi get admin
        tokenManager.setOneSide(newToken);
        setAccessToken(newToken);
        setAdminInfo(currentAdmin);
    };

    async function logout(){ 
        // Gọi logout để backend làm việc các thứ sau đó xóa access_token
        await authService.logOut();
        clearToken();
    };

    const value = {
        accessToken,
        // (if access_token là access_token khác null)
        // Dấu ! đầu tiên: nếu !access_token -> nếu có token thì là False, không có thì là True
        // Dấu ! thứ high: biến đổi ngược lại cho đúng, Ô khê.
        isAuthenticated: !!accessToken,
        currentAdmin: adminInfo,
        clearToken, 
        login,
        logout
    };

    let content;
    if (loading) {content=<StatusLoading/>}
    // else if (error){content = <StatusError message={error}/>}
    else {
        content=(
            <AuthContext.Provider value={value}>
                {children}
            </AuthContext.Provider>
        )
    }
    return content;
};

export const useAuth = () =>{
    return useContext(AuthContext);
}