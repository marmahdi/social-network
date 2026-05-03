export async function logout() {
  try {
    await fetch("http://localhost:8080/api/logout", {
      method: "POST",
      credentials: "include",
    });

    return true;
  } catch (err) {
    console.log("Logout failed");
    return false;
  }
}