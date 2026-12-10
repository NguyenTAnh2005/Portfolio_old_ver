import { useState, useEffect } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { authService } from "../services/auth";
import clsx from "clsx";

import { baseBackground } from "../utils/style";
import { useAuth } from "../contexts/AuthContext";
import { AdminListNavItems } from "../constants/navigation";
import { decodeTokenAndGetTimeISO } from "../utils/decodePayload";
import ThemeToggle from "../components/ui/ThemeToggle";


function AdminLayout(){
    const location = useLocation();
    // const location = useLocation();
    // //  Tự độn cuộn lên đầu trang
    // useEffect(()=>{
    //     window.scroll(0,0);
    // },[location]);
    return(
        <div className={clsx("flex")}>
            <SideBar 
                location={location}
            />
            <div>
                <Outlet/>
            </div>
        </div>
    )
}

const SideBar=({location})=>{
    return(
        <div className="flex flex-col">
            <div>
                <ThemeToggle/>
            </div>
            {AdminListNavItems.map((item, index)=>(
                <NavItem
                location={location}
                key={`admin-nav-${index}`}
                content={item.content}
                Icon={item.Icon}
                linkTo={item.link}
                />
            ))}
            <AdminInfo/>
        </div>
    )
}

const NavItem = ({location, content, Icon, linkTo})=>{
    let isActive = false;
    // Nếu link hiện tại đang là ở index thì buộc phải khớp đường dẫn 100% là "/"
    // Còn với link khác thì chỉ cần start với cụm đó là được bởi 
    // đằng sau link sẽ có thể có thêm path hoặc không
    if (linkTo === "/admin"){
        isActive = location.pathname === "/admin";
    }
    else{
        isActive = location.pathname.startsWith(linkTo);
    }
    return(
        <div className="flex">
            <Link  
                to={linkTo}
                className = {clsx( "flex justify-start gap-2 p-2 w-full rounded-md ", "text-light-text dark:text-dark-text ",
                    isActive && "bg-primary text-white")}
            >
                <Icon />
                <span className="">
                    {content}
                </span>
            </Link>
        </div>
    )
}

const AdminInfo = () =>{
    const {currentAdmin} = useAuth();
    return (
        <div>
            {currentAdmin?.username?? "Đang tải dữ liệu ...."}
        </div>
    )
}
export default AdminLayout;