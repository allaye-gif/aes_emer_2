#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class AESWeatherAPITester:
    def __init__(self, base_url="https://projet-evolution-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.session = requests.Session()
        self.session.headers.update({'Content-Type': 'application/json'})
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name} - {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details
        })

    def test_endpoint(self, name, method, endpoint, expected_status=200, data=None, auth_required=False):
        """Test a single API endpoint"""
        url = f"{self.base_url}/api{endpoint}"
        
        try:
            if method == 'GET':
                response = self.session.get(url)
            elif method == 'POST':
                response = self.session.post(url, json=data)
            elif method == 'PATCH':
                response = self.session.patch(url, json=data)
            elif method == 'DELETE':
                response = self.session.delete(url)
            else:
                self.log_test(name, False, f"Unsupported method: {method}")
                return False, {}

            success = response.status_code == expected_status
            
            if success:
                try:
                    response_data = response.json()
                    self.log_test(name, True, f"Status: {response.status_code}")
                    return True, response_data
                except json.JSONDecodeError:
                    self.log_test(name, True, f"Status: {response.status_code} (No JSON)")
                    return True, {}
            else:
                error_msg = f"Expected {expected_status}, got {response.status_code}"
                try:
                    error_detail = response.json()
                    error_msg += f" - {error_detail}"
                except:
                    error_msg += f" - {response.text[:100]}"
                self.log_test(name, False, error_msg)
                return False, {}

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_authentication(self):
        """Test authentication endpoints"""
        print("\n🔐 Testing Authentication...")
        
        # Test login with correct credentials
        login_data = {
            "email": "previsionniste@aes-meteo.org",
            "password": "AesMeteo2026!"
        }
        
        success, response = self.test_endpoint(
            "Login with valid credentials",
            "POST",
            "/auth/login",
            200,
            login_data
        )
        
        if success and response:
            # Test getting current user
            self.test_endpoint("Get current user", "GET", "/auth/me", 200)
            
            # Test logout
            self.test_endpoint("Logout", "POST", "/auth/logout", 200)
        
        return success

    def test_public_endpoints(self):
        """Test public API endpoints"""
        print("\n🌍 Testing Public Endpoints...")
        
        # Test root endpoint
        self.test_endpoint("API Root", "GET", "/", 200)
        
        # Test weather overview
        success, overview = self.test_endpoint("Weather Overview", "GET", "/weather/overview", 200)
        if success and overview:
            required_fields = ["updateTime", "summary", "maxTemp", "hottestRegion", "cloudiestRegion"]
            missing_fields = [field for field in required_fields if field not in overview]
            if missing_fields:
                self.log_test("Weather Overview Structure", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Weather Overview Structure", True)
        
        # Test weather forecasts
        success, forecasts = self.test_endpoint("Weather Forecasts", "GET", "/weather/forecasts", 200)
        if success and isinstance(forecasts, list) and len(forecasts) > 0:
            forecast = forecasts[0]
            required_fields = ["regionName", "country", "t_min", "t_max", "wind_direction", "wind_speed", "cloud_cover"]
            missing_fields = [field for field in required_fields if field not in forecast]
            if missing_fields:
                self.log_test("Weather Forecasts Structure", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Weather Forecasts Structure", True)
        
        # Test regions
        success, regions = self.test_endpoint("Regions", "GET", "/regions", 200)
        if success and isinstance(regions, list) and len(regions) > 0:
            region = regions[0]
            required_fields = ["id", "country", "name"]
            missing_fields = [field for field in required_fields if field not in region]
            if missing_fields:
                self.log_test("Regions Structure", False, f"Missing fields: {missing_fields}")
            else:
                self.log_test("Regions Structure", True)
        
        # Test alerts
        self.test_endpoint("Legacy Alerts", "GET", "/alerts", 200)
        
        # Test weather alerts
        success, weather_alerts = self.test_endpoint("Weather Alerts", "GET", "/weather-alerts", 200)
        if success and isinstance(weather_alerts, list):
            self.log_test("Weather Alerts Response", True, f"Found {len(weather_alerts)} alerts")
        
        # Test geojson
        success, geojson = self.test_endpoint("GeoJSON Data", "GET", "/geojson", 200)
        if success and isinstance(geojson, list):
            countries = [item.get("country") for item in geojson]
            expected_countries = ["Mali", "Burkina Faso", "Niger"]
            missing_countries = [c for c in expected_countries if c not in countries]
            if missing_countries:
                self.log_test("GeoJSON Countries", False, f"Missing countries: {missing_countries}")
            else:
                self.log_test("GeoJSON Countries", True, f"All AES countries present: {countries}")

    def test_protected_endpoints(self):
        """Test protected endpoints (requires authentication)"""
        print("\n🔒 Testing Protected Endpoints...")
        
        # First login to get authentication
        login_data = {
            "email": "previsionniste@aes-meteo.org", 
            "password": "AesMeteo2026!"
        }
        
        success, _ = self.test_endpoint("Login for protected tests", "POST", "/auth/login", 200, login_data)
        
        if not success:
            self.log_test("Protected Endpoints", False, "Cannot test - login failed")
            return
        
        # Test creating weather alert
        alert_data = {
            "type": "orage",
            "level": "jaune", 
            "title": "Test Alert",
            "description": "Test alert description",
            "country": "Mali",
            "affected_regions": ["Bamako"],
            "valid_from": "2024-01-01T06:00",
            "valid_until": "2024-01-02T06:00",
            "is_active": True
        }
        
        success, alert_response = self.test_endpoint(
            "Create Weather Alert",
            "POST", 
            "/weather-alerts",
            200,
            alert_data
        )
        
        alert_id = None
        if success and alert_response:
            alert_id = alert_response.get("id")
            self.log_test("Weather Alert Creation", True, f"Created alert with ID: {alert_id}")
        
        # Test updating weather alert if we have an ID
        if alert_id:
            update_data = {"title": "Updated Test Alert"}
            self.test_endpoint(
                "Update Weather Alert",
                "PATCH",
                f"/weather-alerts/{alert_id}",
                200,
                update_data
            )
            
            # Test deleting weather alert
            self.test_endpoint(
                "Delete Weather Alert", 
                "DELETE",
                f"/weather-alerts/{alert_id}",
                200
            )

    def run_all_tests(self):
        """Run all tests"""
        print("🚀 Starting AES Weather API Tests...")
        print(f"Testing against: {self.base_url}")
        
        # Test public endpoints first
        self.test_public_endpoints()
        
        # Test authentication
        auth_success = self.test_authentication()
        
        # Test protected endpoints if auth works
        if auth_success:
            self.test_protected_endpoints()
        else:
            print("⚠️  Skipping protected endpoint tests due to auth failure")
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"Tests run: {self.tests_run}")
        print(f"Tests passed: {self.tests_passed}")
        print(f"Success rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        
        if self.tests_passed == self.tests_run:
            print("🎉 All tests passed!")
            return 0
        else:
            print(f"❌ {self.tests_run - self.tests_passed} tests failed")
            return 1

def main():
    tester = AESWeatherAPITester()
    return tester.run_all_tests()

if __name__ == "__main__":
    sys.exit(main())