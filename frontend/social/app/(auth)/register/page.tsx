"use client";
import { useState } from "react";

export default function Register() {
  const [form, setForm] = useState({
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    date_of_birth: "",
    nickname: "",
    about_me: "",
    avatar: null as File | null, // ✅ added here
  });

  const handleChange = (e: any) => {
    const key = e.target.placeholder?.toLowerCase().replace(/ /g, "_");
    setForm({ ...form, [key]: e.target.value });
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();

    const formData = new FormData();

    // append all fields
    Object.entries(form).forEach(([key, value]) => {
      if (key === "avatar") {
        if (value) formData.append("avatar", value);
      } else {
        formData.append(key, value as string);
      }
    });

    try {
      const res = await fetch("http://localhost:8080/api/register", {
        method: "POST",
        body: formData, // ❗ no JSON, no headers
      });

      const data = await res.json();
      console.log(data);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <>
      <h2 className="login-title">Register</h2>

      <form className="login-form" onSubmit={handleSubmit}>
        <div className="input-group">
          <input
            type="file"
            accept="image/*"
            onChange={(e) =>
              setForm({
                ...form,
                avatar: e.target.files?.[0] || null,
              })
            }
          />
        </div>
        
        <div className="input-group">
          <input type="email" placeholder="email" onChange={handleChange} required />
        </div>

        <div className="input-group">
          <input type="password" placeholder="password" onChange={handleChange} required />
        </div>

        <div className="input-group">
          <input type="text" placeholder="first_name" onChange={handleChange} required />
        </div>

        <div className="input-group">
          <input type="text" placeholder="last_name" onChange={handleChange} required />
        </div>

        <div className="input-group">
          <input
            type="date"
            onChange={(e) =>
              setForm({ ...form, date_of_birth: e.target.value })
            }
            required
          />
        </div>

        <div className="input-group">
          <input type="text" placeholder="nickname" onChange={handleChange} />
        </div>

        <div className="input-group">
          <textarea placeholder="about_me" onChange={handleChange}></textarea>
        </div>

        <button type="submit" className="btn-login">
          Create Account
        </button>
      </form>
    </>
  );
}